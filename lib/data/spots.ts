import "server-only";
import { and, asc, eq, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { clubs, playSessions, reviews, spots } from "@/db/schema";

export type SpotSummary = {
  id: string;
  slug: string;
  name: string;
  kind: "public" | "sportpark";
  lat: number;
  lng: number;
  pitchCount: number;
  surface: string | null;
  areaM2: number | null;
  yearBuilt: number | null;
  buurt: string | null;
  wijk: string | null;
  stadsdeel: string | null;
  avgRating: number | null;
  reviewCount: number;
  publicSessionCount: number;
  lastPlayedAt: string | null;
};

export type Club = {
  id: string;
  name: string;
  facilityName: string | null;
  website: string | null;
  address: string | null;
  lat: number;
  lng: number;
};

function summaryQuery() {
  const r = db
    .select({
      spotId: reviews.spotId,
      avg: sql<number>`avg(${reviews.rating})::float`.as("avg"),
      n: sql<number>`count(*)::int`.as("n"),
    })
    .from(reviews)
    .where(eq(reviews.status, "published"))
    .groupBy(reviews.spotId)
    .as("r");
  const ps = db
    .select({
      spotId: playSessions.spotId,
      last: sql<Date>`max(${playSessions.playedAt})`.as("last"),
      n: sql<number>`count(*)::int`.as("ps_n"),
    })
    .from(playSessions)
    .where(eq(playSessions.visibility, "public"))
    .groupBy(playSessions.spotId)
    .as("ps");

  return db
    .select({
      id: spots.id,
      slug: spots.slug,
      name: spots.name,
      kind: spots.kind,
      lat: spots.lat,
      lng: spots.lng,
      pitchCount: spots.pitchCount,
      surface: spots.surface,
      areaM2: spots.areaM2,
      yearBuilt: spots.yearBuilt,
      buurt: spots.buurt,
      wijk: spots.wijk,
      stadsdeel: spots.stadsdeel,
      avgRating: r.avg,
      reviewCount: sql<number>`coalesce(${r.n}, 0)`.mapWith(Number),
      publicSessionCount: sql<number>`coalesce(${ps.n}, 0)`.mapWith(Number),
      lastPlayedAt: ps.last,
    })
    .from(spots)
    .leftJoin(r, eq(r.spotId, spots.id))
    .leftJoin(ps, eq(ps.spotId, spots.id));
}

type Row = Awaited<ReturnType<ReturnType<typeof summaryQuery>["execute"]>>[number];

const toSummary = (row: Row): SpotSummary => ({
  ...row,
  avgRating: row.avgRating == null ? null : Math.round(Number(row.avgRating) * 10) / 10,
  lastPlayedAt: row.lastPlayedAt ? new Date(row.lastPlayedAt).toISOString() : null,
});

/** Every active pitch with its rating and game counts. Shared by the map, the list and the log flow. */
export async function getSpots(): Promise<SpotSummary[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("spots", "reviews", "sessions");
  const rows = await summaryQuery().where(eq(spots.isActive, true)).orderBy(asc(spots.name));
  return rows.map(toSummary);
}

export async function getSpotBySlug(slug: string): Promise<SpotSummary | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("spots", "reviews", "sessions", `spot:${slug}`);
  const [row] = await summaryQuery().where(eq(spots.slug, slug)).limit(1);
  return row ? toSummary(row) : null;
}

export async function getSpotSlugs(): Promise<string[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("spots");
  const rows = await db.select({ slug: spots.slug }).from(spots).where(eq(spots.isActive, true));
  return rows.map((r) => r.slug);
}

export async function getClubs(): Promise<Club[]> {
  "use cache";
  cacheLife("days");
  cacheTag("spots");
  return db
    .select({
      id: clubs.id,
      name: clubs.name,
      facilityName: clubs.facilityName,
      website: clubs.website,
      address: clubs.address,
      lat: clubs.lat,
      lng: clubs.lng,
    })
    .from(clubs)
    .where(and(eq(clubs.isActive, true)))
    .orderBy(asc(clubs.name));
}
