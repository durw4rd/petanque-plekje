"use server";

import { randomUUID } from "node:crypto";
import { and, count, eq, gte, sql } from "drizzle-orm";
import { updateTag } from "next/cache";
import { db } from "@/db";
import { lockSpotWrites } from "@/db/locks";
import { spotEdits, spots } from "@/db/schema";
import { createNeighbourhoodLookup } from "@/lib/amsterdam/client";
import { assignSlugs, cleanName } from "@/lib/amsterdam/normalize";
import type { Neighbourhood } from "@/lib/amsterdam/types";
import { haversine } from "@/lib/geo";
import { getSessionUser } from "@/lib/session";
import { DUPLICATE_BLOCK_M, SPOTS_PER_USER_PER_DAY, spotInput, type SpotInput } from "@/lib/validation";
import { contributionsEnabled, dataSources } from "@/flags";

export type AddSpotResult =
  | { ok: true; slug: string }
  | { ok: false; error: string; existing?: { name: string; slug: string } };

const round6 = (n: number) => Math.round(n * 1e6) / 1e6;
const NO_HOOD: Neighbourhood = { buurt: null, wijk: null, stadsdeel: null };

/** The city's neighbourhood lookup, capped so a slow API doesn't hold up the form. The nightly sync fills gaps. */
async function neighbourhoodOf(lat: number, lng: number): Promise<Neighbourhood> {
  const lookup = createNeighbourhoodLookup(await dataSources());
  const timeout = new Promise<Neighbourhood>((resolve) => setTimeout(() => resolve(NO_HOOD), 6000));
  return Promise.race([lookup(lat, lng), timeout]);
}

/**
 * Adds a pitch the city's data doesn't list. It goes live straight away, credited to the player,
 * and the nightly Amsterdam sync never touches it (`source = 'community'`).
 */
export async function addSpot(raw: SpotInput): Promise<AddSpotResult> {
  const me = await getSessionUser();
  if (!me) return { ok: false, error: "Sign in to add a pitch." };
  if (!(await contributionsEnabled())) return { ok: false, error: "Adding pitches is paused for the moment." };

  const parsed = spotInput.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the form." };
  const input = parsed.data;
  const lat = round6(input.lat);
  const lng = round6(input.lng);
  const name = cleanName(input.name) || input.name;

  // Answer the common refusals before the slow neighbourhood lookup; they're checked again under the lock.
  const early = await refusal(db, me.id, lat, lng);
  if (early) return early;
  const hood = await neighbourhoodOf(lat, lng);
  const now = new Date();

  try {
    const result = await db.transaction(async (tx): Promise<AddSpotResult> => {
      // One writer at a time (players and the nightly sync), so two people can't both pass the
      // duplicate and daily checks, and nobody can take a slug the sync is about to write.
      await lockSpotWrites(tx);
      const refused = await refusal(tx, me.id, lat, lng);
      if (refused) return refused;

      const existing = await tx.select({ sourceKey: spots.sourceKey, slug: spots.slug }).from(spots);
      const [spot] = assignSlugs(
        [
          {
            sourceKey: `community:${randomUUID()}`,
            kind: "public",
            name,
            lat,
            lng,
            pitchCount: input.pitchCount,
            surface: input.surface,
            areaM2: null,
            yearBuilt: null,
            raw: {},
          },
        ],
        new Map(existing.map((s) => [s.sourceKey, s.slug])),
      );
      const [row] = await tx
        .insert(spots)
        .values({
          ...spot,
          ...hood,
          source: "community",
          addedBy: me.id,
          description: input.description,
          descriptionUpdatedBy: input.description ? me.id : null,
          descriptionUpdatedAt: input.description ? now : null,
          isActive: true,
          syncedAt: now,
        })
        .returning({ id: spots.id });
      await tx.insert(spotEdits).values({
        spotId: row.id,
        userId: me.id,
        kind: "create",
        after: { name, lat, lng, pitchCount: input.pitchCount, surface: input.surface },
      });
      // The first description is logged like any later edit, so the owner can undo it the same way.
      if (input.description) {
        await tx.insert(spotEdits).values({
          spotId: row.id,
          userId: me.id,
          kind: "description",
          before: { description: null },
          after: { description: input.description },
        });
      }
      return { ok: true, slug: spot.slug };
    });
    if (!result.ok) return result;
    updateTag("spots");
    return result;
  } catch (e) {
    console.error("[addSpot] failed", e);
    return { ok: false, error: "Couldn't add the pitch. Try again." };
  }
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Why a pitch can't be added here and now: another pitch within 25 m, or the daily limit. */
async function refusal(q: typeof db | Tx, userId: string, lat: number, lng: number): Promise<AddSpotResult | null> {
  // A box of roughly 110 m by 100 m around the pin, then the exact distance.
  const close = await q
    .select({ name: spots.name, slug: spots.slug, lat: spots.lat, lng: spots.lng })
    .from(spots)
    .where(and(eq(spots.isActive, true), sql`abs(${spots.lat} - ${lat}) < 0.001 and abs(${spots.lng} - ${lng}) < 0.0015`));
  const dupe = close.find((s) => haversine(s, { lat, lng }) < DUPLICATE_BLOCK_M);
  if (dupe) {
    return { ok: false, error: `${dupe.name} is already on the map right here.`, existing: { name: dupe.name, slug: dupe.slug } };
  }
  const [{ n }] = await q
    .select({ n: count() })
    .from(spots)
    .where(and(eq(spots.addedBy, userId), gte(spots.createdAt, new Date(Date.now() - 24 * 3600_000))));
  if (n >= SPOTS_PER_USER_PER_DAY) return { ok: false, error: "That's a lot of new pitches for one day. Try again tomorrow." };
  return null;
}
