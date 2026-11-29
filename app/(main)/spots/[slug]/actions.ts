"use server";

import { del, head } from "@vercel/blob";
import { and, count, eq, gte, inArray } from "drizzle-orm";
import { updateTag } from "next/cache";
import { db } from "@/db";
import { reviews, spotEdits, spotPhotos, spots } from "@/db/schema";
import type { UploadedPhoto } from "@/app/(main)/partie/actions";
import { getSessionUser } from "@/lib/session";
import { z } from "zod";
import {
  attachPhotosInput,
  reviewInput,
  SPOT_PHOTOS_MAX,
  SPOT_PHOTOS_PER_USER,
  spotDescriptionInput,
  spotPhotoPrefix,
} from "@/lib/validation";
import { contributionsEnabled, reviewsEnabled } from "@/flags";

export type ActionState = { ok: boolean; error?: string; fieldErrors?: Record<string, string[]> } | null;

async function tagsFor(spotId: string) {
  const [spot] = await db.select({ slug: spots.slug }).from(spots).where(eq(spots.id, spotId));
  updateTag("reviews");
  updateTag(`reviews:${spotId}`);
  if (spot) updateTag(`spot:${spot.slug}`);
}

/** Creates or updates the signed-in user's review of a spot (one per person per spot). */
export async function saveReview(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getSessionUser();
  if (!user) return { ok: false, error: "Sign in to leave a review." };
  if (!(await reviewsEnabled())) return { ok: false, error: "Reviews are paused for the moment." };

  const parsed = reviewInput.safeParse({
    spotId: formData.get("spotId"),
    rating: formData.get("rating"),
    comment: formData.get("comment") ?? undefined,
  });
  if (!parsed.success) {
    return { ok: false, error: "Check the form.", fieldErrors: parsed.error.flatten().fieldErrors };
  }
  const { spotId, rating, comment } = parsed.data;
  await db
    .insert(reviews)
    .values({ spotId, userId: user.id, rating, comment })
    .onConflictDoUpdate({
      target: [reviews.spotId, reviews.userId],
      set: { rating, comment, status: "published", updatedAt: new Date() },
    });
  await tagsFor(spotId);
  return { ok: true };
}

export async function deleteReview(spotId: string): Promise<ActionState> {
  const user = await getSessionUser();
  if (!user) return { ok: false, error: "Sign in first." };
  await db.delete(reviews).where(and(eq(reviews.spotId, spotId), eq(reviews.userId, user.id)));
  await tagsFor(spotId);
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* Descriptions and photos: any signed-in player, live straight away.  */
/* Every change is written to spot_edits so it can be undone.          */
/* ------------------------------------------------------------------ */

/** Edits and uploads one person can make in a day, across all pitches. */
const EDITS_PER_DAY = 60;

type Contributor = { id: string };
type Spot = { id: string; slug: string };

async function canContribute(spotId: string): Promise<{ ok: true; me: Contributor; spot: Spot } | { ok: false; error: string }> {
  const me = await getSessionUser();
  if (!me) return { ok: false, error: "Sign in first." };
  if (!(await contributionsEnabled())) return { ok: false, error: "Adding to pitches is paused for the moment." };
  const [spot] = await db
    .select({ id: spots.id, slug: spots.slug, isActive: spots.isActive })
    .from(spots)
    .where(eq(spots.id, spotId));
  if (!spot || !spot.isActive) return { ok: false, error: "That pitch isn't on the map any more." };
  const [{ n }] = await db
    .select({ n: count() })
    .from(spotEdits)
    .where(and(eq(spotEdits.userId, me.id), gte(spotEdits.createdAt, new Date(Date.now() - 24 * 3600_000))));
  if (n >= EDITS_PER_DAY) return { ok: false, error: "That's a lot of changes for one day. Try again tomorrow." };
  return { ok: true, me, spot: { id: spot.id, slug: spot.slug } };
}

/** Writes the pitch description, wiki-style. An empty text clears it. */
export async function saveDescription(spotId: string, description: string): Promise<ActionState> {
  const parsed = spotDescriptionInput.safeParse({ spotId, description });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the text." };
  const check = await canContribute(spotId);
  if (!check.ok) return check;
  const { me, spot } = check;
  const next = parsed.data.description;

  const changed = await db.transaction(async (tx) => {
    // Lock the row, so concurrent edits each log the text they actually replaced.
    const [row] = await tx.select({ description: spots.description }).from(spots).where(eq(spots.id, spot.id)).for("update");
    if (!row || row.description === next) return false;
    await tx
      .update(spots)
      .set({ description: next, descriptionUpdatedBy: me.id, descriptionUpdatedAt: new Date() })
      .where(eq(spots.id, spot.id));
    await tx.insert(spotEdits).values({
      spotId: spot.id,
      userId: me.id,
      kind: "description",
      before: { description: row.description },
      after: { description: next },
    });
    return true;
  });
  if (changed) {
    updateTag(`spot-details:${spot.id}`);
    updateTag(`spot:${spot.slug}`);
  }
  return { ok: true };
}

function photoTags(spot: { id: string; slug: string }) {
  updateTag(`spot-photos:${spot.id}`);
  updateTag(`spot:${spot.slug}`);
  updateTag("spots");
}

/**
 * Records pitch photos the browser uploaded straight to the private Blob store.
 * Only the caller's own uploads count: they live under `spots/<spot>/<user>/`, a path the
 * upload route issues tokens for to that user alone. Anything else in `photos` is ignored,
 * never deleted, so nobody can remove or claim someone else's photo by naming its path.
 */
export async function attachSpotPhotos(rawSpotId: string, rawPhotos: UploadedPhoto[]): Promise<ActionState> {
  const parsed = attachPhotosInput.safeParse({
    spotId: rawSpotId,
    photos: rawPhotos?.map?.((p) => ({ ...p, width: Math.round(p.width), height: Math.round(p.height) })),
  });
  if (!parsed.success) return { ok: false, error: "Those photos didn't upload. Try again." };
  const { spotId, photos } = parsed.data;
  const check = await canContribute(spotId);
  if (!check.ok) return check;
  const { me, spot } = check;
  const prefix = spotPhotoPrefix(spot.id, me.id);
  const own = [...new Map(photos.filter((p) => p.pathname.startsWith(prefix)).map((p) => [p.pathname, p])).values()];
  if (own.length === 0) return { ok: false, error: "Those photos didn't upload. Try again." };

  const recorded = await db
    .select({ pathname: spotPhotos.blobPathname })
    .from(spotPhotos)
    .where(inArray(spotPhotos.blobPathname, own.map((p) => p.pathname)));
  const known = new Set(recorded.map((r) => r.pathname));
  const uploaded: UploadedPhoto[] = [];
  for (const p of own) if (!known.has(p.pathname) && (await head(p.pathname).catch(() => null))) uploaded.push(p);

  const { added, extra } = await db.transaction(async (tx) => {
    // Lock the pitch so two uploads at once can't both take the last free slot.
    await tx.select({ id: spots.id }).from(spots).where(eq(spots.id, spot.id)).for("update");
    const [mine] = await tx
      .select({ n: count() })
      .from(spotPhotos)
      .where(and(eq(spotPhotos.spotId, spot.id), eq(spotPhotos.userId, me.id)));
    const [all] = await tx.select({ n: count() }).from(spotPhotos).where(eq(spotPhotos.spotId, spot.id));
    const room = Math.max(0, Math.min(SPOT_PHOTOS_PER_USER - mine.n, SPOT_PHOTOS_MAX - all.n));
    // Look again under the lock: a double submit may have recorded some of these meanwhile, and
    // those must be neither inserted twice nor deleted as overflow.
    const nowRecorded = new Set(
      (
        await tx
          .select({ pathname: spotPhotos.blobPathname })
          .from(spotPhotos)
          .where(inArray(spotPhotos.blobPathname, uploaded.length ? uploaded.map((p) => p.pathname) : [""]))
      ).map((r) => r.pathname),
    );
    const pending = uploaded.filter((p) => !nowRecorded.has(p.pathname));
    const take = pending.slice(0, room);
    if (take.length) {
      const rows = await tx
        .insert(spotPhotos)
        .values(take.map((p) => ({ spotId: spot.id, userId: me.id, blobPathname: p.pathname, width: p.width, height: p.height })))
        .returning({ id: spotPhotos.id });
      await tx.insert(spotEdits).values(rows.map((r) => ({ spotId: spot.id, userId: me.id, kind: "photo_add" as const, after: { photoId: r.id } })));
    }
    return { added: take.length, extra: pending.slice(room).map((p) => p.pathname) };
  });
  // Over the cap: these are the caller's own uploads that were never recorded, so they go.
  if (extra.length) await del(extra).catch(() => {});
  photoTags(spot);
  return added < photos.length
    ? { ok: true, error: `Only ${added} of ${photos.length} photos were added: at most ${SPOT_PHOTOS_PER_USER} each per pitch.` }
    : { ok: true };
}

/** The uploader removes one of their pitch photos: the blob goes first, then the row. */
export async function deleteSpotPhoto(photoId: string): Promise<ActionState> {
  const me = await getSessionUser();
  if (!me) return { ok: false, error: "Sign in first." };
  if (!z.uuid().safeParse(photoId).success) return { ok: false, error: "You can only delete photos you added." };
  const [row] = await db
    .select({ id: spotPhotos.id, pathname: spotPhotos.blobPathname, userId: spotPhotos.userId, spotId: spots.id, slug: spots.slug })
    .from(spotPhotos)
    .innerJoin(spots, eq(spots.id, spotPhotos.spotId))
    .where(eq(spotPhotos.id, photoId));
  if (!row || row.userId !== me.id) return { ok: false, error: "You can only delete photos you added." };
  // Keep the row if the file can't be removed, so the photo can still be deleted later and no blob is lost track of.
  try {
    await del(row.pathname);
  } catch {
    return { ok: false, error: "Couldn't delete the photo. Try again." };
  }
  await db.transaction(async (tx) => {
    await tx.delete(spotPhotos).where(eq(spotPhotos.id, row.id));
    await tx.insert(spotEdits).values({ spotId: row.spotId, userId: me.id, kind: "photo_remove", before: { photoId: row.id } });
  });
  photoTags({ id: row.spotId, slug: row.slug });
  return { ok: true };
}
