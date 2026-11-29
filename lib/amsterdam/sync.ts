import { and, eq, isNull, notInArray, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { clubs, spots } from "@/db/schema";
import {
  createNeighbourhoodLookup,
  fetchPublicPitches,
  fetchSportparkPitches,
  fetchSportProviders,
} from "./client";
import { lockSpotWrites } from "@/db/locks";
import { assignSlugs, normalizeClubs, normalizeToestellen, normalizeVelden } from "./normalize";
import { DEFAULT_DATA_SOURCES, type DataSourcesConfig } from "./types";

export type SyncSummary = {
  spots: { upserted: number; deactivated: number; enriched: number };
  clubs: { upserted: number; deactivated: number };
  skipped?: string;
};

/**
 * Pulls pétanque pitches and clubs from the city's open data and upserts them.
 * Spots that disappear upstream are deactivated, never deleted, so their reviews and sessions survive.
 * Pitches players added (`source = 'community'`) are never deactivated or overwritten here.
 */
export async function syncAmsterdamData(
  db: Db,
  config: DataSourcesConfig = DEFAULT_DATA_SOURCES,
): Promise<SyncSummary> {
  if (!config.syncEnabled) {
    return { spots: { upserted: 0, deactivated: 0, enriched: 0 }, clubs: { upserted: 0, deactivated: 0 }, skipped: "sync disabled by flag" };
  }

  const [toestellen, velden, aanbieders] = await Promise.all([
    fetchPublicPitches(config),
    fetchSportparkPitches(config),
    fetchSportProviders(config),
  ]);

  const now = new Date();
  // Slugs are picked and written under the same lock players take when adding a pitch, so the two
  // can never hand out the same slug.
  const { keys, deactivated } = await db.transaction(async (tx) => {
    await lockSpotWrites(tx);
    const existing = await tx.select({ sourceKey: spots.sourceKey, slug: spots.slug }).from(spots);
    const normalized = assignSlugs(
      [...normalizeToestellen(toestellen, config), ...normalizeVelden(velden, config)],
      new Map(existing.map((s) => [s.sourceKey, s.slug])),
    );

    // A failed or empty upstream response must never wipe the map.
    if (normalized.length === 0) throw new Error("Amsterdam API returned no pétanque pitches; aborting sync.");

    for (const spot of normalized) {
      await tx
        .insert(spots)
        .values({ ...spot, isActive: true, syncedAt: now })
        .onConflictDoUpdate({
          target: spots.sourceKey,
          set: {
            kind: spot.kind,
            name: spot.name,
            lat: spot.lat,
            lng: spot.lng,
            pitchCount: spot.pitchCount,
            surface: spot.surface,
            areaM2: spot.areaM2,
            yearBuilt: spot.yearBuilt,
            raw: spot.raw,
            isActive: true,
            syncedAt: now,
          },
        });
    }

    const keys = normalized.map((s) => s.sourceKey);
    const deactivated = await tx
      .update(spots)
      .set({ isActive: false })
      .where(and(eq(spots.source, "amsterdam"), eq(spots.isActive, true), notInArray(spots.sourceKey, keys)))
      .returning({ id: spots.id });
    return { keys, deactivated };
  });

  // Neighbourhood names: look up only active spots that don't have one yet. This also fills in
  // community pitches whose lookup failed when they were added.
  const lookup = createNeighbourhoodLookup(config);
  const missing = await db
    .select({ id: spots.id, lat: spots.lat, lng: spots.lng })
    .from(spots)
    .where(and(eq(spots.isActive, true), isNull(spots.buurt)));
  let enriched = 0;
  for (const spot of missing) {
    const hood = await lookup(spot.lat, spot.lng);
    if (!hood.buurt) continue;
    await db.update(spots).set(hood).where(eq(spots.id, spot.id));
    enriched++;
  }

  const normalizedClubs = normalizeClubs(aanbieders, config);
  for (const club of normalizedClubs) {
    await db
      .insert(clubs)
      .values({ ...club, isActive: true, syncedAt: now })
      .onConflictDoUpdate({ target: clubs.sourceId, set: { ...club, isActive: true, syncedAt: now } });
  }
  const clubIds = normalizedClubs.map((c) => c.sourceId);
  const clubsDeactivated = clubIds.length
    ? await db
        .update(clubs)
        .set({ isActive: false })
        .where(and(eq(clubs.isActive, true), notInArray(clubs.sourceId, clubIds)))
        .returning({ id: clubs.id })
    : [];

  return {
    spots: { upserted: keys.length, deactivated: deactivated.length, enriched },
    clubs: { upserted: normalizedClubs.length, deactivated: clubsDeactivated.length },
  };
}

/** Row counts, for the CLI and health checks. */
export async function countRows(db: Db) {
  const [row] = await db
    .select({
      publicSpots: sql<number>`count(*) filter (where ${spots.kind} = 'public' and ${spots.isActive})`.mapWith(Number),
      sportparks: sql<number>`count(*) filter (where ${spots.kind} = 'sportpark' and ${spots.isActive})`.mapWith(Number),
      pitches: sql<number>`coalesce(sum(${spots.pitchCount}) filter (where ${spots.isActive}), 0)`.mapWith(Number),
    })
    .from(spots);
  const [clubRow] = await db
    .select({ clubs: sql<number>`count(*) filter (where ${clubs.isActive})`.mapWith(Number) })
    .from(clubs);
  return { ...row, ...clubRow };
}
