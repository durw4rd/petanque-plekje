import { describe, expect, it } from "vitest";
import type { GameView, PlayerView, SessionView } from "@/lib/data/sessions";
import { carnetStats, isFanny, resultFor } from "@/lib/stats";

const ME = "user-me";
const p = (name: string, linkedUserId: string | null = null): PlayerView => ({
  id: name,
  displayName: name,
  linkedUserId,
  linkedUsername: null,
  isSelf: linkedUserId === ME,
});
const me = p("Camille", ME);
const sophie = p("Sophie");
const jean = p("Jean");
const marc = p("Marc");

let gameId = 0;
const game = (seq: number, a: PlayerView[], b: PlayerView[], scoreA: number, scoreB: number): GameView => ({
  id: `g${++gameId}`,
  seq,
  format: "doublette",
  scoreA,
  scoreB,
  targetScore: 13,
  teamA: a,
  teamB: b,
});
const session = (id: string, playedAt: string, spot: string, games: GameView[]): SessionView => ({
  id,
  playedAt,
  visibility: "public",
  comment: null,
  spot: { id: spot, slug: spot, name: spot, buurt: null, stadsdeel: null },
  createdBy: { id: ME, name: "Camille", username: "camille" },
  games,
  photos: [],
});

describe("results", () => {
  it("reads the result from the viewer's team, whichever side they're on", () => {
    expect(resultFor(game(1, [me, sophie], [jean, marc], 13, 7), ME)).toBe("won");
    expect(resultFor(game(1, [jean, marc], [me, sophie], 13, 7), ME)).toBe("lost");
    expect(resultFor(game(1, [jean], [marc], 13, 7), ME)).toBeNull();
  });
  it("spots a fanny", () => {
    expect(isFanny(game(1, [me], [jean], 13, 0))).toBe(true);
    expect(isFanny(game(1, [me], [jean], 13, 1))).toBe(false);
    expect(isFanny(game(1, [me], [jean], 5, 0))).toBe(false);
  });
});

describe("carnetStats", () => {
  // Newest first, like the carnet query.
  const sessions = [
    session("s3", "2026-11-20T15:00:00Z", "krugerplein", [
      game(1, [me, sophie], [jean, marc], 13, 7),
      game(2, [me, sophie], [jean, marc], 13, 0),
    ]),
    session("s2", "2026-11-10T15:00:00Z", "lutmastraat", [game(1, [me, jean], [sophie, marc], 13, 11)]),
    session("s1", "2026-11-01T15:00:00Z", "krugerplein", [game(1, [me], [marc], 2, 13)]),
  ];
  const stats = carnetStats(sessions, ME);

  it("counts games, wins and the win rate", () => {
    expect(stats.games).toBe(4);
    expect(stats.wins).toBe(3);
    expect(stats.losses).toBe(1);
    expect(stats.winRate).toBe(75);
  });
  it("tracks the current streak from the newest game", () => {
    expect(stats.streak).toBe(3);
  });
  it("counts fannies given", () => {
    expect(stats.fanniesGiven).toBe(1);
    expect(stats.fanniesTaken).toBe(0);
  });
  it("finds the favourite pitch and best partner", () => {
    expect(stats.favouriteSpot?.slug).toBe("krugerplein");
    expect(stats.bestPartner).toEqual({ name: "Sophie", wins: 2, games: 2 });
  });
  it("handles an empty carnet", () => {
    const empty = carnetStats([], ME);
    expect(empty.winRate).toBeNull();
    expect(empty.favouriteSpot).toBeNull();
  });
});
