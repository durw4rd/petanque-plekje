"use server";

import { del, head } from "@vercel/blob";
import { and, count, eq, inArray, sql } from "drizzle-orm";
import { updateTag } from "next/cache";
import { db } from "@/db";
import { gamePlayers, games, players, playSessions, sessionPhotos, spots, user as userTable } from "@/db/schema";
import { updateReviewTags, upsertReview } from "@/lib/reviews-write";
import { getSessionUser } from "@/lib/session";
import { playerKey, resolveTeams, sessionInput, type SessionInput } from "@/lib/validation";
import { reviewsEnabled, sessionLoggingEnabled, sessionSettings } from "@/flags";

export type SaveResult = { ok: true; id: string } | { ok: false; error: string };

/** Clears every cache that shows this session: the spot's feed, the map's counts, and each player's carnet. */
async function invalidate(sessionId: string | null, spotId: string, userIds: Iterable<string>) {
  const [spot] = await db.select({ slug: spots.slug }).from(spots).where(eq(spots.id, spotId));
  updateTag("sessions");
  updateTag(`sessions:spot:${spotId}`);
  if (spot) updateTag(`spot:${spot.slug}`);
  for (const id of new Set(userIds)) updateTag(`carnet:${id}`);
  if (sessionId) updateTag(`session:${sessionId}`);
}

async function linkedUsersOf(sessionId: string): Promise<string[]> {
  const { rows } = await db.execute<{ id: string }>(sql`
    select distinct p.linked_user_id as id
    from game_players gp
    join players p on p.id = gp.player_id
    join games g on g.id = gp.game_id
    where g.session_id = ${sessionId} and p.linked_user_id is not null`);
  return rows.map((r) => r.id);
}

/** Exact @username lookup, for tagging a player. Returns no other user data. */
export async function lookupUsername(username: string) {
  const me = await getSessionUser();
  if (!me) return null;
  const clean = username.trim().replace(/^@/, "").toLowerCase();
  if (!/^[a-z0-9_]{3,24}$/.test(clean)) return null;
  const [row] = await db
    .select({ id: userTable.id, username: userTable.displayUsername, name: userTable.name })
    .from(userTable)
    .where(eq(userTable.username, clean))
    .limit(1);
  if (!row) return null;
  return { id: row.id, username: row.username ?? clean, firstName: row.name.split(/\s+/)[0] ?? row.name };
}

/**
 * Creates a session, or replaces one the user logged before (`sessionId`). A `review` of the pitch
 * is saved in the same transaction while reviews are on, and quietly dropped while they're paused.
 */
export async function saveSession(raw: SessionInput, sessionId?: string): Promise<SaveResult> {
  const me = await getSessionUser();
  if (!me) return { ok: false, error: "Sign in to log a game." };
  if (!(await sessionLoggingEnabled())) return { ok: false, error: "Logging games is paused for the moment." };

  const parsed = sessionInput.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the form." };
  const input = parsed.data;

  const [spot] = await db.select({ id: spots.id }).from(spots).where(eq(spots.id, input.spotId));
  if (!spot) return { ok: false, error: "That pitch doesn't exist." };

  const previousTagged = sessionId ? await linkedUsersOf(sessionId) : [];
  const review = input.review && (await reviewsEnabled()) ? input.review : null;

  try {
    const id = await db.transaction(async (tx) => {
      // Resolve players to roster rows, creating new names as needed.
      const ids = new Map<string, string>();
      const existingIds = input.players.filter((p) => p.kind === "existing").map((p) => p.playerId);
      if (existingIds.length) {
        const owned = await tx
          .select({ id: players.id })
          .from(players)
          .where(and(eq(players.ownerUserId, me.id), inArray(players.id, existingIds)));
        if (owned.length !== new Set(existingIds).size) throw new Error("Unknown player in your roster.");
      }
      for (const p of input.players) {
        if (p.kind === "existing") {
          ids.set(p.playerId, p.playerId);
          continue;
        }
        let linkedUserId: string | null = null;
        if (p.linkUsername) {
          const [u] = await tx.select({ id: userTable.id }).from(userTable).where(eq(userTable.username, p.linkUsername));
          if (!u) throw new Error(`No Plekje player called @${p.linkUsername}.`);
          linkedUserId = u.id;
        }
        const [found] = await tx
          .select({ id: players.id, linkedUserId: players.linkedUserId })
          .from(players)
          .where(and(eq(players.ownerUserId, me.id), sql`lower(${players.displayName}) = lower(${p.displayName})`));
        if (found) {
          if (linkedUserId && found.linkedUserId !== linkedUserId) {
            await tx.update(players).set({ linkedUserId }).where(eq(players.id, found.id));
          }
          ids.set(p.tempId, found.id);
        } else {
          const [created] = await tx
            .insert(players)
            .values({ ownerUserId: me.id, displayName: p.displayName, linkedUserId })
            .returning({ id: players.id });
          ids.set(p.tempId, created.id);
        }
      }

      let id = sessionId;
      if (id) {
        const [existing] = await tx
          .select({ createdBy: playSessions.createdBy })
          .from(playSessions)
          .where(eq(playSessions.id, id));
        if (!existing || existing.createdBy !== me.id) throw new Error("You can only edit games you logged.");
        await tx
          .update(playSessions)
          .set({ spotId: input.spotId, playedAt: input.playedAt, visibility: input.visibility, comment: input.comment })
          .where(eq(playSessions.id, id));
        await tx.delete(games).where(eq(games.sessionId, id));
      } else {
        const [created] = await tx
          .insert(playSessions)
          .values({
            spotId: input.spotId,
            createdBy: me.id,
            playedAt: input.playedAt,
            visibility: input.visibility,
            comment: input.comment,
          })
          .returning({ id: playSessions.id });
        id = created.id;
      }

      for (const [i, g] of input.games.entries()) {
        const teams = resolveTeams(g, (k) => ids.get(k)!);
        if (!teams) throw new Error(`Game ${i + 1} has the same player on both teams. Check the names.`);
        const [game] = await tx
          .insert(games)
          .values({
            sessionId: id,
            seq: i + 1,
            format: teams.format,
            scoreA: g.scoreA,
            scoreB: g.scoreB,
            targetScore: g.targetScore,
          })
          .returning({ id: games.id });
        await tx.insert(gamePlayers).values([
          ...teams.teamA.map((playerId) => ({ gameId: game.id, playerId, team: "a" as const })),
          ...teams.teamB.map((playerId) => ({ gameId: game.id, playerId, team: "b" as const })),
        ]);
      }

      // Recently used players float to the top of the roster.
      const used = [...new Set(input.players.map((p) => ids.get(playerKey(p))!))];
      await tx.update(players).set({ updatedAt: new Date() }).where(inArray(players.id, used));

      if (review) await upsertReview({ userId: me.id, spotId: input.spotId, ...review }, tx);
      return id;
    });

    const tagged = await linkedUsersOf(id);
    await invalidate(id, input.spotId, [me.id, ...tagged, ...previousTagged]);
    if (review) await updateReviewTags(input.spotId);
    return { ok: true, id };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Couldn't save the game." };
  }
}

export async function deleteSession(sessionId: string): Promise<{ ok: boolean; error?: string }> {
  const me = await getSessionUser();
  if (!me) return { ok: false, error: "Sign in first." };
  const [s] = await db
    .select({ createdBy: playSessions.createdBy, spotId: playSessions.spotId })
    .from(playSessions)
    .where(eq(playSessions.id, sessionId));
  if (!s || s.createdBy !== me.id) return { ok: false, error: "You can only delete games you logged." };
  const tagged = await linkedUsersOf(sessionId);
  const photos = await db
    .select({ pathname: sessionPhotos.blobPathname })
    .from(sessionPhotos)
    .where(eq(sessionPhotos.sessionId, sessionId));
  if (photos.length) await del(photos.map((p) => p.pathname)).catch(() => {});
  await db.delete(playSessions).where(eq(playSessions.id, sessionId));
  await invalidate(sessionId, s.spotId, [me.id, ...tagged]);
  return { ok: true };
}

/** A tagged player removes their tag: the logger's roster entry for them is unlinked. */
export async function untagMe(sessionId: string): Promise<{ ok: boolean; error?: string }> {
  const me = await getSessionUser();
  if (!me) return { ok: false, error: "Sign in first." };
  const [s] = await db
    .select({ createdBy: playSessions.createdBy, spotId: playSessions.spotId })
    .from(playSessions)
    .where(eq(playSessions.id, sessionId));
  if (!s) return { ok: false, error: "Not found." };
  await db
    .update(players)
    .set({ linkedUserId: null })
    .where(and(eq(players.ownerUserId, s.createdBy), eq(players.linkedUserId, me.id), eq(players.isSelf, false)));
  await invalidate(sessionId, s.spotId, [me.id, s.createdBy]);
  return { ok: true };
}

export type UploadedPhoto = { pathname: string; width: number; height: number };

/** Records photos the browser uploaded straight to Blob, after checking they belong to this session. */
export async function attachPhotos(sessionId: string, photos: UploadedPhoto[]): Promise<{ ok: boolean; error?: string }> {
  const me = await getSessionUser();
  if (!me) return { ok: false, error: "Sign in first." };
  const [s] = await db
    .select({ createdBy: playSessions.createdBy, spotId: playSessions.spotId })
    .from(playSessions)
    .where(eq(playSessions.id, sessionId));
  if (!s || s.createdBy !== me.id) return { ok: false, error: "Not your game." };
  const { maxPhotos } = await sessionSettings();
  const [{ n }] = await db.select({ n: count() }).from(sessionPhotos).where(eq(sessionPhotos.sessionId, sessionId));
  const room = Math.max(0, maxPhotos - n);
  const prefix = `sessions/${sessionId}/`;
  const valid: UploadedPhoto[] = [];
  for (const p of photos.slice(0, room)) {
    if (!p.pathname.startsWith(prefix)) continue;
    const exists = await head(p.pathname).catch(() => null);
    if (exists) valid.push(p);
  }
  if (valid.length) {
    await db.insert(sessionPhotos).values(
      valid.map((p, i) => ({
        sessionId,
        blobPathname: p.pathname,
        width: Math.round(p.width),
        height: Math.round(p.height),
        seq: n + i,
      })),
    );
  }
  await invalidate(sessionId, s.spotId, [me.id, ...(await linkedUsersOf(sessionId))]);
  return { ok: true };
}

export async function deletePhoto(photoId: string): Promise<{ ok: boolean }> {
  const me = await getSessionUser();
  if (!me) return { ok: false };
  const [row] = await db
    .select({ pathname: sessionPhotos.blobPathname, sessionId: sessionPhotos.sessionId, createdBy: playSessions.createdBy, spotId: playSessions.spotId })
    .from(sessionPhotos)
    .innerJoin(playSessions, eq(playSessions.id, sessionPhotos.sessionId))
    .where(eq(sessionPhotos.id, photoId));
  if (!row || row.createdBy !== me.id) return { ok: false };
  await del(row.pathname).catch(() => {});
  await db.delete(sessionPhotos).where(eq(sessionPhotos.id, photoId));
  await invalidate(row.sessionId, row.spotId, [me.id]);
  return { ok: true };
}
