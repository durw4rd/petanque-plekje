import type { GameView, SessionView } from "@/lib/data/sessions";

export type GameResult = "won" | "lost" | "draw";

/** The viewer's side in a game, found through the player linked to them. */
export function viewerTeam(game: GameView, viewerId: string): "a" | "b" | null {
  if (game.teamA.some((p) => p.linkedUserId === viewerId)) return "a";
  if (game.teamB.some((p) => p.linkedUserId === viewerId)) return "b";
  return null;
}

export function resultFor(game: GameView, viewerId: string): GameResult | null {
  const team = viewerTeam(game, viewerId);
  if (!team) return null;
  const mine = team === "a" ? game.scoreA : game.scoreB;
  const theirs = team === "a" ? game.scoreB : game.scoreA;
  return mine > theirs ? "won" : mine < theirs ? "lost" : "draw";
}

/** A fanny: the losing team didn't score at all (13–0, or 0 against whatever the target was). */
export function isFanny(game: GameView): boolean {
  return Math.min(game.scoreA, game.scoreB) === 0 && Math.max(game.scoreA, game.scoreB) >= game.targetScore;
}

export type CarnetStats = {
  sessions: number;
  games: number;
  wins: number;
  losses: number;
  winRate: number | null;
  /** Positive: current winning streak; negative: losing streak. */
  streak: number;
  fanniesGiven: number;
  fanniesTaken: number;
  favouriteSpot: { slug: string; name: string; count: number } | null;
  bestPartner: { name: string; wins: number; games: number } | null;
};

/** Stats from the viewer's side. Sessions must be sorted newest first. */
export function carnetStats(sessions: SessionView[], viewerId: string): CarnetStats {
  let games = 0;
  let wins = 0;
  let losses = 0;
  let fanniesGiven = 0;
  let fanniesTaken = 0;
  let streak = 0;
  let streakOpen = true;
  const spots = new Map<string, { slug: string; name: string; count: number }>();
  const partners = new Map<string, { name: string; wins: number; games: number }>();

  for (const s of sessions) {
    const spot = spots.get(s.spot.id) ?? { slug: s.spot.slug, name: s.spot.name, count: 0 };
    spot.count++;
    spots.set(s.spot.id, spot);

    // Newest game first within a session, to keep the streak in time order.
    for (const g of [...s.games].sort((a, b) => b.seq - a.seq)) {
      const result = resultFor(g, viewerId);
      if (!result) continue;
      games++;
      if (result === "won") wins++;
      if (result === "lost") losses++;
      if (isFanny(g)) {
        if (result === "won") fanniesGiven++;
        if (result === "lost") fanniesTaken++;
      }
      if (streakOpen) {
        if (result === "draw") streakOpen = false;
        else if (streak === 0) streak = result === "won" ? 1 : -1;
        else if ((streak > 0) === (result === "won")) streak += streak > 0 ? 1 : -1;
        else streakOpen = false;
      }
      const team = viewerTeam(g, viewerId)!;
      for (const p of team === "a" ? g.teamA : g.teamB) {
        if (p.linkedUserId === viewerId) continue;
        const key = p.linkedUserId ?? `name:${p.displayName.toLowerCase()}`;
        const entry = partners.get(key) ?? { name: p.displayName, wins: 0, games: 0 };
        entry.games++;
        if (result === "won") entry.wins++;
        partners.set(key, entry);
      }
    }
  }

  const favouriteSpot = [...spots.values()].sort((a, b) => b.count - a.count)[0] ?? null;
  const bestPartner =
    [...partners.values()].filter((p) => p.wins > 0).sort((a, b) => b.wins - a.wins || a.games - b.games)[0] ?? null;

  return {
    sessions: sessions.length,
    games,
    wins,
    losses,
    winRate: games ? Math.round((wins / games) * 100) : null,
    streak,
    fanniesGiven,
    fanniesTaken,
    favouriteSpot,
    bestPartner,
  };
}
