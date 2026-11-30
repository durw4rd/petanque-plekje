import "server-only";
import { and, desc, eq } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { reviews, user } from "@/db/schema";

export type Review = {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  updatedAt: string;
  author: { id: string; name: string; username: string | null; image: string | null };
};

export async function getReviews(spotId: string): Promise<Review[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("reviews", `reviews:${spotId}`);
  const rows = await db
    .select({
      id: reviews.id,
      rating: reviews.rating,
      comment: reviews.comment,
      createdAt: reviews.createdAt,
      updatedAt: reviews.updatedAt,
      authorId: user.id,
      authorName: user.name,
      authorUsername: user.displayUsername,
      authorImage: user.image,
    })
    .from(reviews)
    .innerJoin(user, eq(user.id, reviews.userId))
    .where(and(eq(reviews.spotId, spotId), eq(reviews.status, "published")))
    .orderBy(desc(reviews.updatedAt))
    .limit(100);
  return rows.map((r) => ({
    id: r.id,
    rating: r.rating,
    comment: r.comment,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
    author: { id: r.authorId, name: firstName(r.authorName), username: r.authorUsername, image: r.authorImage },
  }));
}

export type MyReview = { rating: number; comment: string | null };

/** The signed-in user's own published reviews, by pitch id, so the log flow can start from them. */
export async function getUserReviews(userId: string): Promise<Record<string, MyReview>> {
  "use cache";
  cacheLife("hours");
  cacheTag("reviews");
  const rows = await db
    .select({ spotId: reviews.spotId, rating: reviews.rating, comment: reviews.comment })
    .from(reviews)
    .where(and(eq(reviews.userId, userId), eq(reviews.status, "published")));
  return Object.fromEntries(rows.map((r) => [r.spotId, { rating: r.rating, comment: r.comment }]));
}

/** Public pages show first names only. */
export function firstName(name: string): string {
  return name.trim().split(/\s+/)[0] || name;
}
