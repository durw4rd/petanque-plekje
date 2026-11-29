import "server-only";
import { eq, or } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { gamePlayers, games, players, playSessions } from "@/db/schema";

/** Pitches a user has played on: sessions they logged or were tagged in. */
export async function getPlayedSpotIds(userId: string): Promise<string[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag(`carnet:${userId}`);
  const rows = await db
    .selectDistinct({ spotId: playSessions.spotId })
    .from(playSessions)
    .leftJoin(games, eq(games.sessionId, playSessions.id))
    .leftJoin(gamePlayers, eq(gamePlayers.gameId, games.id))
    .leftJoin(players, eq(players.id, gamePlayers.playerId))
    .where(or(eq(playSessions.createdBy, userId), eq(players.linkedUserId, userId)));
  return rows.map((r) => r.spotId);
}

