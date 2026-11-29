"use server";

import { del, head } from "@vercel/blob";
import { and, count, eq, gte } from "drizzle-orm";
import { updateTag } from "next/cache";
import { db } from "@/db";
import { reviews, spotEdits, spotPhotos, spots } from "@/db/schema";
import type { UploadedPhoto } from "@/app/(main)/partie/actions";
import { getSessionUser } from "@/lib/session";
import { reviewInput, SPOT_PHOTOS_MAX, SPOT_PHOTOS_PER_USER, spotDescriptionInput } from "@/lib/validation";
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
type Spot = { id: string; slug: string; description: string | null };

async function canContribute(spotId: string): Promise<{ ok: true; me: Contributor; spot: Spot } | { ok: false; error: string }> {
  const me = await getSessionUser();
  if (!me) return { ok: false, error: "Sign in first." };
  if (!(await contributionsEnabled())) return { ok: false, error: "Adding to pitches is paused for the moment." };
  const [spot] = await db
    .select({ id: spots.id, slug: spots.slug, description: spots.description, isActive: spots.isActive })
    .from(spots)
    .where(eq(spots.id, spotId));
  if (!spot || !spot.isActive) return { ok: false, error: "That pitch isn't on the map any more." };
  const [{ n }] = await db
    .select({ n: count() })
    .from(spotEdits)
    .where(and(eq(spotEdits.userId, me.id), gte(spotEdits.createdAt, new Date(Date.now() - 24 * 3600_000))));
  if (n >= EDITS_PER_DAY) return { ok: false, error: "That's a lot of changes for one day. Try again tomorrow." };
  return { ok: true, me, spot };
}

/** Writes the pitch description, wiki-style. An empty text clears it. */
export async function saveDescription(spotId: string, description: string): Promise<ActionState> {
  const parsed = spotDescriptionInput.safeParse({ spotId, description });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the text." };
  const check = await canContribute(spotId);
  if (!check.ok) return check;
  const { me, spot } = check;
  const next = parsed.data.description;
  if (next === spot.description) return { ok: true };

  await db.transaction(async (tx) => {
    await tx
      .update(spots)
      .set({ description: next, descriptionUpdatedBy: me.id, descriptionUpdatedAt: new Date() })
      .where(eq(spots.id, spot.id));
    await tx.insert(spotEdits).values({
      spotId: spot.id,
      userId: me.id,
      kind: "description",
      before: { description: spot.description },
      after: { description: next },
    });
  });
  updateTag(`spot-details:${spot.id}`);
  updateTag(`spot:${spot.slug}`);
  return { ok: true };
}

function photoTags(spot: { id: string; slug: string }) {
  updateTag(`spot-photos:${spot.id}`);
  updateTag(`spot:${spot.slug}`);
  updateTag("spots");
}

/** Records pitch photos the browser uploaded straight to the private Blob store. */
export async function attachSpotPhotos(spotId: string, photos: UploadedPhoto[]): Promise<ActionState> {
  const check = await canContribute(spotId);
  if (!check.ok) {
    // Don't leave unrecorded uploads behind.
    await del(photos.filter((p) => p.pathname.startsWith(`spots/${spotId}/`)).map((p) => p.pathname)).catch(() => {});
    return check;
  }
  const { me, spot } = check;
  const prefix = `spots/${spot.id}/`;
  const [[mine], [all]] = await Promise.all([
    db.select({ n: count() }).from(spotPhotos).where(and(eq(spotPhotos.spotId, spot.id), eq(spotPhotos.userId, me.id))),
    db.select({ n: count() }).from(spotPhotos).where(eq(spotPhotos.spotId, spot.id)),
  ]);
  const room = Math.max(0, Math.min(SPOT_PHOTOS_PER_USER - mine.n, SPOT_PHOTOS_MAX - all.n));

  const valid: UploadedPhoto[] = [];
  const extra: string[] = [];
  for (const p of photos) {
    if (!p.pathname.startsWith(prefix)) continue;
    if (valid.length >= room) {
      extra.push(p.pathname);
      continue;
    }
    if (await head(p.pathname).catch(() => null)) valid.push(p);
  }
  if (extra.length) await del(extra).catch(() => {});
  if (valid.length) {
    await db.transaction(async (tx) => {
      const rows = await tx
        .insert(spotPhotos)
        .values(valid.map((p) => ({ spotId: spot.id, userId: me.id, blobPathname: p.pathname, width: Math.round(p.width), height: Math.round(p.height) })))
        .returning({ id: spotPhotos.id });
      await tx.insert(spotEdits).values(rows.map((r) => ({ spotId: spot.id, userId: me.id, kind: "photo_add" as const, after: { photoId: r.id } })));
    });
  }
  photoTags(spot);
  return valid.length < photos.length
    ? { ok: true, error: `Only ${valid.length} of ${photos.length} photos were added: at most ${SPOT_PHOTOS_PER_USER} each per pitch.` }
    : { ok: true };
}

/** The uploader removes one of their pitch photos: the blob goes first, then the row. */
export async function deleteSpotPhoto(photoId: string): Promise<ActionState> {
  const me = await getSessionUser();
  if (!me) return { ok: false, error: "Sign in first." };
  const [row] = await db
    .select({ id: spotPhotos.id, pathname: spotPhotos.blobPathname, userId: spotPhotos.userId, spotId: spots.id, slug: spots.slug })
    .from(spotPhotos)
    .innerJoin(spots, eq(spots.id, spotPhotos.spotId))
    .where(eq(spotPhotos.id, photoId));
  if (!row || row.userId !== me.id) return { ok: false, error: "You can only delete photos you added." };
  await del(row.pathname).catch(() => {});
  await db.transaction(async (tx) => {
    await tx.delete(spotPhotos).where(eq(spotPhotos.id, row.id));
    await tx.insert(spotEdits).values({ spotId: row.spotId, userId: me.id, kind: "photo_remove", before: { photoId: row.id } });
  });
  photoTags({ id: row.spotId, slug: row.slug });
  return { ok: true };
}
