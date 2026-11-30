import "server-only";
import { and, count, desc, eq, inArray, or, sql, type SQL } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";
import { db } from "@/db";
import { players, playSessions } from "@/db/schema";

export type PlayerView = {
  id: string;
  displayName: string;
  linkedUserId: string | null;
  linkedUsername: string | null;
  isSelf: boolean;
};

export type GameView = {
  id: string;
  seq: number;
  format: "tete-a-tete" | "doublette" | "triplette" | "libre";
  scoreA: number;
  scoreB: number;
  targetScore: number;
  teamA: PlayerView[];
  teamB: PlayerView[];
};

export type SessionView = {
  id: string;
  playedAt: string;
  visibility: "public" | "private";
  comment: string | null;
  spot: { id: string; slug: string; name: string; buurt: string | null; stadsdeel: string | null };
  createdBy: { id: string; name: string; username: string | null };
  games: GameView[];
  photos: { id: string; width: number; height: number }[];
};

function loadSessions(where: SQL | undefined, limit = 50) {
  return db.query.playSessions.findMany({
    where,
    orderBy: [desc(playSessions.playedAt)],
    limit,
    with: {
      spot: { columns: { id: true, slug: true, name: true, buurt: true, stadsdeel: true } },
      creator: { columns: { id: true, name: true, displayUsername: true } },
      photos: { columns: { id: true, width: true, height: true }, orderBy: (p, { asc }) => [asc(p.seq)] },
      games: {
        orderBy: (g, { asc }) => [asc(g.seq)],
        with: {
          players: {
            with: {
              player: {
                columns: { id: true, displayName: true, linkedUserId: true, isSelf: true },
                with: { linkedUser: { columns: { name: true, displayUsername: true } } },
              },
            },
          },
        },
      },
    },
  });
}

type Loaded = Awaited<ReturnType<typeof loadSessions>>[number];
type LoadedPlayer = Loaded["games"][number]["players"][number]["player"];

/** "Jean Dupont" → "Jean D." */
export function shortName(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length < 2) return parts[0] ?? name;
  return `${parts[0]} ${parts[parts.length - 1].charAt(0).toUpperCase()}.`;
}

/**
 * Public pages show untagged players as "First L."; tagged players by their @username.
 * The people in the session see the names as they were typed.
 */
function toView(s: Loaded, { publicView }: { publicView: boolean }): SessionView {
  const player = (p: LoadedPlayer): PlayerView => {
    const username = p.linkedUser?.displayUsername ?? null;
    let displayName = p.displayName;
    if (p.linkedUserId && publicView) displayName = username ?? shortName(p.linkedUser?.name ?? p.displayName);
    else if (publicView) displayName = shortName(p.displayName);
    return { id: p.id, displayName, linkedUserId: p.linkedUserId, linkedUsername: username, isSelf: p.isSelf };
  };
  return {
    id: s.id,
    playedAt: s.playedAt.toISOString(),
    visibility: s.visibility,
    comment: s.comment,
    spot: s.spot,
    createdBy: { id: s.creator.id, name: shortName(s.creator.name), username: s.creator.displayUsername },
    games: s.games.map((g) => ({
      id: g.id,
      seq: g.seq,
      format: g.format,
      scoreA: g.scoreA,
      scoreB: g.scoreB,
      targetScore: g.targetScore,
      teamA: g.players.filter((gp) => gp.team === "a").map((gp) => player(gp.player)),
      teamB: g.players.filter((gp) => gp.team === "b").map((gp) => player(gp.player)),
    })),
    photos: s.photos,
  };
}

/** Sessions with at least one player tagged to the user. */
async function taggedSessionIds(userId: string): Promise<string[]> {
  const { rows } = await db.execute<{ id: string }>(sql`
    select distinct g.session_id as id
    from game_players gp
    join players p on p.id = gp.player_id
    join games g on g.id = gp.game_id
    where p.linked_user_id = ${userId}`);
  return rows.map((r) => r.id);
}

/** Public games at a spot, newest first. */
export async function getSpotSessions(spotId: string): Promise<SessionView[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("sessions", `sessions:spot:${spotId}`);
  const rows = await loadSessions(and(eq(playSessions.spotId, spotId), eq(playSessions.visibility, "public")), 30);
  return rows.map((s) => toView(s, { publicView: true }));
}

/** Sessions logged by the user or tagged with them. */
async function ownSessionsWhere(userId: string) {
  const tagged = await taggedSessionIds(userId);
  return tagged.length ? or(eq(playSessions.createdBy, userId), inArray(playSessions.id, tagged)) : eq(playSessions.createdBy, userId);
}

/** Everything in a user's carnet: logged by them or tagged with them. Only call with the signed-in user's id. */
export async function getCarnetSessions(userId: string): Promise<SessionView[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("sessions", `carnet:${userId}`);
  const rows = await loadSessions(await ownSessionsWhere(userId), 500);
  return rows.map((s) => toView(s, { publicView: false }));
}

/**
 * The user's own games at one spot (logged by them or tagged with them), private ones included,
 * newest first, and how many of all of them are private. Only call with the signed-in user's id.
 */
export async function getOwnSpotSessions(userId: string, spotId: string): Promise<{ sessions: SessionView[]; privateCount: number }> {
  "use cache";
  cacheLife("minutes");
  cacheTag("sessions", `carnet:${userId}`, `sessions:spot:${spotId}`);
  const where = and(eq(playSessions.spotId, spotId), await ownSessionsWhere(userId));
  const [rows, [{ n }]] = await Promise.all([
    loadSessions(where, 30),
    db.select({ n: count() }).from(playSessions).where(and(where, eq(playSessions.visibility, "private"))),
  ]);
  return { sessions: rows.map((s) => toView(s, { publicView: false })), privateCount: n };
}

export type SessionAccess = { session: SessionView; canEdit: boolean; isTagged: boolean };

/** One session, if the viewer may see it: public, logged by them, or tagged with them. */
export async function getSessionForViewer(sessionId: string, viewerId: string | null): Promise<SessionAccess | null> {
  const [row] = await loadSessions(eq(playSessions.id, sessionId), 1);
  if (!row) return null;
  const isCreator = viewerId != null && row.createdBy === viewerId;
  const isTagged =
    viewerId != null && row.games.some((g) => g.players.some((gp) => gp.player.linkedUserId === viewerId));
  if (row.visibility === "private" && !isCreator && !isTagged) return null;
  return {
    session: toView(row, { publicView: !isCreator && !isTagged }),
    canEdit: isCreator,
    isTagged: isTagged && !isCreator,
  };
}

export type RosterPlayer = { id: string; displayName: string; linkedUserId: string | null; linkedUsername: string | null; isSelf: boolean };

/** The signed-in user's roster: their own players, "Moi" first, then most recently used. */
export async function getRoster(userId: string): Promise<RosterPlayer[]> {
  const rows = await db.query.players.findMany({
    where: eq(players.ownerUserId, userId),
    orderBy: [desc(players.isSelf), desc(players.updatedAt)],
    columns: { id: true, displayName: true, linkedUserId: true, isSelf: true },
    with: { linkedUser: { columns: { displayUsername: true } } },
  });
  return rows.map((r) => ({
    id: r.id,
    displayName: r.displayName,
    linkedUserId: r.linkedUserId,
    linkedUsername: r.linkedUser?.displayUsername ?? null,
    isSelf: r.isSelf,
  }));
}
