"use server";

import { and, eq } from "drizzle-orm";
import { updateTag } from "next/cache";
import { db } from "@/db";
import { reviews, spots } from "@/db/schema";
import { getSessionUser } from "@/lib/session";
import { reviewInput } from "@/lib/validation";
import { reviewsEnabled } from "@/flags";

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
