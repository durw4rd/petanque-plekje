import "server-only";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { clubs, playSessions, reviews, spotPhotos, spots, user } from "@/db/schema";
import { shortName } from "./sessions";

export type SpotSummary = {
  id: string;
  slug: string;
  name: string;
  kind: "public" | "sportpark";
  source: "amsterdam" | "community";
  isActive: boolean;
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
  photoCount: number;
  /** The newest published photo, for thumbnails. */
  coverPhotoId: string | null;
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
  const ph = db
    .select({
      spotId: spotPhotos.spotId,
      n: sql<number>`count(*)::int`.as("ph_n"),
      cover: sql<string>`(array_agg(${spotPhotos.id} order by ${spotPhotos.createdAt} desc))[1]`.as("cover"),
    })
    .from(spotPhotos)
    .where(eq(spotPhotos.status, "published"))
    .groupBy(spotPhotos.spotId)
    .as("ph");

  return db
    .select({
      id: spots.id,
      slug: spots.slug,
      name: spots.name,
      kind: spots.kind,
      source: spots.source,
      isActive: spots.isActive,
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
      photoCount: sql<number>`coalesce(${ph.n}, 0)`.mapWith(Number),
      coverPhotoId: ph.cover,
    })
    .from(spots)
    .leftJoin(r, eq(r.spotId, spots.id))
    .leftJoin(ps, eq(ps.spotId, spots.id))
    .leftJoin(ph, eq(ph.spotId, spots.id));
}

type Row = Awaited<ReturnType<ReturnType<typeof summaryQuery>["execute"]>>[number];

const toSummary = (row: Row): SpotSummary => ({
  ...row,
  avgRating: row.avgRating == null ? null : Math.round(Number(row.avgRating) * 10) / 10,
  lastPlayedAt: row.lastPlayedAt ? new Date(row.lastPlayedAt).toISOString() : null,
  coverPhotoId: row.coverPhotoId ?? null,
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

/** How a contributor is credited in public: @username, or "First L." before they picked one. */
export function publicName(name: string, username: string | null): string {
  return username ? `@${username}` : shortName(name);
}

export type SpotDetails = {
  description: string | null;
  descriptionEditedBy: string | null;
  descriptionEditedAt: string | null;
  addedBy: string | null;
};

/** What players wrote about a pitch, and who added it. Kept out of `SpotSummary`, which every map load sends. */
export async function getSpotDetails(spotId: string): Promise<SpotDetails> {
  "use cache";
  cacheLife("hours");
  cacheTag(`spot-details:${spotId}`);
  const editor = alias(user, "editor");
  const adder = alias(user, "adder");
  const [row] = await db
    .select({
      description: spots.description,
      descriptionUpdatedAt: spots.descriptionUpdatedAt,
      editorName: editor.name,
      editorUsername: editor.displayUsername,
      adderName: adder.name,
      adderUsername: adder.displayUsername,
    })
    .from(spots)
    .leftJoin(editor, eq(editor.id, spots.descriptionUpdatedBy))
    .leftJoin(adder, eq(adder.id, spots.addedBy))
    .where(eq(spots.id, spotId))
    .limit(1);
  if (!row) return { description: null, descriptionEditedBy: null, descriptionEditedAt: null, addedBy: null };
  return {
    description: row.description,
    descriptionEditedBy: row.editorName ? publicName(row.editorName, row.editorUsername) : null,
    descriptionEditedAt: row.descriptionUpdatedAt?.toISOString() ?? null,
    addedBy: row.adderName ? publicName(row.adderName, row.adderUsername) : null,
  };
}

export type SpotPhoto = { id: string; width: number; height: number; userId: string; by: string; createdAt: string };

/** Published photos of a pitch, newest first. */
export async function getSpotPhotos(spotId: string): Promise<SpotPhoto[]> {
  "use cache";
  cacheLife("hours");
  cacheTag(`spot-photos:${spotId}`);
  const rows = await db
    .select({
      id: spotPhotos.id,
      width: spotPhotos.width,
      height: spotPhotos.height,
      userId: spotPhotos.userId,
      createdAt: spotPhotos.createdAt,
      name: user.name,
      username: user.displayUsername,
    })
    .from(spotPhotos)
    .innerJoin(user, eq(user.id, spotPhotos.userId))
    .where(and(eq(spotPhotos.spotId, spotId), eq(spotPhotos.status, "published")))
    .orderBy(desc(spotPhotos.createdAt))
    .limit(60);
  return rows.map((r) => ({
    id: r.id,
    width: r.width,
    height: r.height,
    userId: r.userId,
    by: publicName(r.name, r.username),
    createdAt: r.createdAt.toISOString(),
  }));
}

/**
 * Photo counts the upload limits use: hidden photos included, as the server counts them.
 * Not cached: it's per viewer, and right after an upload it must be current.
 */
export async function getSpotPhotoCounts(spotId: string, userId: string | null): Promise<{ mine: number; all: number }> {
  const [row] = await db
    .select({
      all: sql<number>`count(*)::int`,
      mine: userId ? sql<number>`count(*) filter (where ${spotPhotos.userId} = ${userId})::int` : sql<number>`0`,
    })
    .from(spotPhotos)
    .where(eq(spotPhotos.spotId, spotId));
  return { mine: Number(row?.mine ?? 0), all: Number(row?.all ?? 0) };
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
