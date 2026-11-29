import { del, list } from "@vercel/blob";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { and, count, eq, gte } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { spotEdits, spotPhotos, spots } from "@/db/schema";
import { getSessionUser } from "@/lib/session";
import {
  SPOT_PHOTO_MAX_MB,
  SPOT_PHOTOS_MAX,
  SPOT_PHOTOS_PER_USER,
  SPOT_UPLOADS_PER_DAY,
  spotPhotoPrefix,
  userSpotPhotoPrefix,
} from "@/lib/validation";
import { contributionsEnabled } from "@/flags";

/**
 * Issues short-lived tokens so the browser can upload a pitch photo straight to the private Blob
 * store. Any signed-in player can add a few photos to an active pitch. The photo is recorded
 * afterwards by the `attachSpotPhotos` server action, and served by /api/spot-photos/[id].
 */
export async function POST(request: Request) {
  const body = (await request.json()) as HandleUploadBody;
  try {
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        const me = await getSessionUser();
        if (!me) throw new Error("Sign in first.");
        if (!(await contributionsEnabled())) throw new Error("Adding photos is paused for the moment.");
        const { spotId } = JSON.parse(clientPayload ?? "{}") as { spotId?: string };
        // The path must carry the uploader's id: attachSpotPhotos only accepts the caller's own folder.
        if (!spotId || !/^[0-9a-f-]{36}$/i.test(spotId) || !pathname.startsWith(spotPhotoPrefix(spotId, me.id))) {
          throw new Error("Bad upload path.");
        }
        const [spot] = await db.select({ isActive: spots.isActive }).from(spots).where(eq(spots.id, spotId));
        if (!spot?.isActive) throw new Error("That pitch isn't on the map any more.");
        const [[mine], [all]] = await Promise.all([
          db.select({ n: count() }).from(spotPhotos).where(and(eq(spotPhotos.spotId, spotId), eq(spotPhotos.userId, me.id))),
          db.select({ n: count() }).from(spotPhotos).where(eq(spotPhotos.spotId, spotId)),
        ]);
        if (mine.n >= SPOT_PHOTOS_PER_USER) throw new Error(`At most ${SPOT_PHOTOS_PER_USER} photos each per pitch.`);
        if (all.n >= SPOT_PHOTOS_MAX) throw new Error("This pitch has all the photos it can take.");
        // Count the files themselves too, so uploads that never get attached can't pile up. Files that
        // were never attached and are over an hour old are leftovers from a failed attach: they're
        // removed and don't count, so they can't lock anyone out.
        const blobs = await allFiles(userSpotPhotoPrefix(me.id));
        const recorded = new Set(
          (await db.select({ pathname: spotPhotos.blobPathname }).from(spotPhotos).where(eq(spotPhotos.userId, me.id))).map((r) => r.pathname),
        );
        const age = (b: { uploadedAt: Date }) => Date.now() - new Date(b.uploadedAt).getTime();
        const leftovers = blobs.filter((b) => !recorded.has(b.pathname) && age(b) > 3600_000);
        if (leftovers.length) await del(leftovers.map((b) => b.pathname)).catch(() => {});
        const pendingHere = blobs.filter(
          (b) => b.pathname.startsWith(spotPhotoPrefix(spotId, me.id)) && !recorded.has(b.pathname) && age(b) <= 3600_000,
        ).length;
        const here = mine.n + pendingHere;
        // The day's count comes from the edit log, which keeps every attached photo even after it's
        // deleted, plus uploads still waiting to be attached, so deleting doesn't refill the allowance.
        const [{ attachedToday }] = await db
          .select({ attachedToday: count() })
          .from(spotEdits)
          .where(and(eq(spotEdits.userId, me.id), eq(spotEdits.kind, "photo_add"), gte(spotEdits.createdAt, new Date(Date.now() - 24 * 3600_000))));
        const pending = blobs.filter((b) => !recorded.has(b.pathname) && age(b) <= 3600_000).length;
        const today = attachedToday + pending;
        if (here >= SPOT_PHOTOS_PER_USER) throw new Error(`At most ${SPOT_PHOTOS_PER_USER} photos each per pitch.`);
        if (today >= SPOT_UPLOADS_PER_DAY) throw new Error("That's a lot of photos for one day. Try again tomorrow.");
        return {
          // WebP only: the app re-encodes every photo in the browser (which drops EXIF and GPS),
          // so an original JPEG straight from a camera can't be uploaded and served publicly.
          allowedContentTypes: ["image/webp"],
          maximumSizeInBytes: SPOT_PHOTO_MAX_MB * 1024 * 1024,
          addRandomSuffix: true,
        };
      },
    });
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 400 });
  }
}

/** Every file under a prefix, page by page. Refuses past 10 000 files rather than count a partial list. */
async function allFiles(prefix: string) {
  const files: { pathname: string; uploadedAt: Date }[] = [];
  let cursor: string | undefined;
  do {
    const page = await list({ prefix, limit: 1000, cursor });
    files.push(...page.blobs);
    cursor = page.hasMore ? page.cursor : undefined;
    if (files.length >= 10_000) throw new Error("Too many photos uploaded. Ask the owner to tidy up.");
  } while (cursor);
  return files;
}
