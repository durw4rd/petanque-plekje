import "server-only";
import { eq } from "drizzle-orm";
import { updateTag } from "next/cache";
import { db } from "@/db";
import { reviews, spots } from "@/db/schema";

type Executor = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Creates or updates a user's review of a pitch (one per person per pitch). Kept out of the
 * "use server" files so it isn't callable from the browser on its own.
 */
export async function upsertReview(
  review: { userId: string; spotId: string; rating: number; comment: string | null },
  exec: Executor = db,
) {
  const { userId, spotId, rating, comment } = review;
  await exec
    .insert(reviews)
    .values({ spotId, userId, rating, comment })
    .onConflictDoUpdate({
      target: [reviews.spotId, reviews.userId],
      set: { rating, comment, status: "published", updatedAt: new Date() },
    });
}

/** Clears the caches that show a pitch's reviews. Server actions only (`updateTag`). */
export async function updateReviewTags(spotId: string) {
  const [spot] = await db.select({ slug: spots.slug }).from(spots).where(eq(spots.id, spotId));
  updateTag("reviews");
  updateTag(`reviews:${spotId}`);
  if (spot) updateTag(`spot:${spot.slug}`);
}
