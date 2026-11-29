import { describe, expect, it } from "vitest";
import { formatFor, reviewInput, sessionInput } from "@/lib/validation";
import { formatDistance, haversine } from "@/lib/geo";

const SPOT = "3f1c2b8e-1a2b-4c3d-8e9f-0a1b2c3d4e5f";
const ME = "0b6f1e1e-2222-4333-8444-555566667777";

describe("sessionInput", () => {
  const base = {
    spotId: SPOT,
    playedAt: new Date(Date.now() - 3600_000).toISOString(),
    visibility: "public",
    players: [
      { kind: "existing", playerId: ME },
      { kind: "new", tempId: "n_1", displayName: "Jean Dupont", linkUsername: null },
    ],
    games: [{ teamA: [ME], teamB: ["n_1"], scoreA: 13, scoreB: 9 }],
  };
  it("accepts a valid tête-à-tête", () => {
    expect(sessionInput.safeParse(base).success).toBe(true);
  });
  it("rejects a player on both teams", () => {
    const r = sessionInput.safeParse({ ...base, games: [{ teamA: [ME], teamB: [ME], scoreA: 13, scoreB: 0 }] });
    expect(r.success).toBe(false);
  });
  it("rejects unknown players in a game", () => {
    const r = sessionInput.safeParse({ ...base, games: [{ teamA: [ME], teamB: ["ghost"], scoreA: 13, scoreB: 0 }] });
    expect(r.success).toBe(false);
  });
  it("rejects games in the future", () => {
    const r = sessionInput.safeParse({ ...base, playedAt: new Date(Date.now() + 86_400_000).toISOString() });
    expect(r.success).toBe(false);
  });
  it("names the format from team sizes", () => {
    expect(formatFor(1, 1)).toBe("tete-a-tete");
    expect(formatFor(2, 2)).toBe("doublette");
    expect(formatFor(3, 3)).toBe("triplette");
    expect(formatFor(2, 1)).toBe("libre");
  });
});

describe("reviewInput", () => {
  it("bounds the rating", () => {
    expect(reviewInput.safeParse({ spotId: SPOT, rating: 6 }).success).toBe(false);
    expect(reviewInput.safeParse({ spotId: SPOT, rating: "4", comment: "  " }).data?.comment).toBeNull();
  });
});

describe("geo", () => {
  it("measures Dam to Museumplein at about 2 km", () => {
    const d = haversine({ lat: 52.3731, lng: 4.8926 }, { lat: 52.3573, lng: 4.8818 });
    expect(d).toBeGreaterThan(1800);
    expect(d).toBeLessThan(2100);
    expect(formatDistance(d)).toMatch(/^1,9 km|^2,0 km/);
    expect(formatDistance(340)).toBe("340 m");
  });
});
