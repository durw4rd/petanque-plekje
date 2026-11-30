import { describe, expect, it } from "vitest";
import { attachPhotosInput, formatFor, resolveTeams, reviewInput, sessionInput, spotDescriptionInput, spotInput } from "@/lib/validation";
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
  it("takes an optional review of the pitch", () => {
    expect(sessionInput.safeParse({ ...base, review: null }).data?.review).toBeNull();
    expect(sessionInput.safeParse({ ...base, review: { rating: 4, comment: null } }).data?.review).toEqual({ rating: 4, comment: null });
    expect(sessionInput.safeParse({ ...base, review: { rating: 5, comment: "  Shady  " } }).data?.review?.comment).toBe("Shady");
    expect(sessionInput.safeParse({ ...base, review: { rating: 0 } }).success).toBe(false);
  });
  it("names the format from team sizes", () => {
    expect(formatFor(1, 1)).toBe("tete-a-tete");
    expect(formatFor(2, 2)).toBe("doublette");
    expect(formatFor(3, 3)).toBe("triplette");
    expect(formatFor(2, 1)).toBe("libre");
  });
  it("resolves teams to roster ids, merging keys that land on one player", () => {
    // Two new players typed with the same name resolve to the same roster row.
    const ids: Record<string, string> = { me: "p-me", n1: "p-jan", n2: "p-jan", n3: "p-ans" };
    const idOf = (k: string) => ids[k];
    expect(resolveTeams({ teamA: ["me"], teamB: ["n1", "n2"] }, idOf)).toEqual({
      teamA: ["p-me"],
      teamB: ["p-jan"],
      format: "tete-a-tete",
    });
    expect(resolveTeams({ teamA: ["me", "n3"], teamB: ["n1", "n2"] }, idOf)?.format).toBe("libre");
    expect(resolveTeams({ teamA: ["me", "n1"], teamB: ["n2"] }, idOf)).toBeNull();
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

describe("spotInput", () => {
  const base = { name: "Westerpark speeltuin", lat: 52.386, lng: 4.873, pitchCount: 2, surface: "Gravel", description: "" };
  it("accepts a pitch in Amsterdam and empties a blank description", () => {
    const r = spotInput.safeParse(base);
    expect(r.success).toBe(true);
    expect(r.data?.description).toBeNull();
  });
  it("accepts Weesp, at the edge of the city", () => {
    expect(spotInput.safeParse({ ...base, lat: 52.307, lng: 5.042 }).success).toBe(true);
  });
  it("rejects a pitch outside Amsterdam", () => {
    const r = spotInput.safeParse({ ...base, lat: 51.92, lng: 4.48 }); // Rotterdam
    expect(r.success).toBe(false);
    expect(r.error?.issues[0].message).toMatch(/outside Amsterdam/);
  });
  it("rejects short names and silly pitch counts", () => {
    expect(spotInput.safeParse({ ...base, name: "ab" }).success).toBe(false);
    expect(spotInput.safeParse({ ...base, pitchCount: 0 }).success).toBe(false);
    expect(spotInput.safeParse({ ...base, pitchCount: 21 }).success).toBe(false);
  });
  it("only takes known surfaces, and none", () => {
    expect(spotInput.safeParse({ ...base, surface: "Lava" }).success).toBe(false);
    expect(spotInput.safeParse({ ...base, surface: null }).data?.surface).toBeNull();
  });
});

describe("spotDescriptionInput", () => {
  it("trims and caps the text", () => {
    expect(spotDescriptionInput.parse({ spotId: SPOT, description: "  Shady, two benches.  " }).description).toBe("Shady, two benches.");
    expect(spotDescriptionInput.safeParse({ spotId: SPOT, description: "x".repeat(1001) }).success).toBe(false);
  });
  it("lets a description be cleared", () => {
    expect(spotDescriptionInput.parse({ spotId: SPOT, description: "" }).description).toBeNull();
  });
});

describe("attachPhotosInput", () => {
  const photo = { pathname: `spot-photos/u1/${SPOT}/photo-abc.webp`, width: 2048, height: 1536 };
  it("accepts what the uploader reports", () => {
    expect(attachPhotosInput.safeParse({ spotId: SPOT, photos: [photo] }).success).toBe(true);
  });
  it("rejects a bad pitch id, odd sizes and too many photos", () => {
    expect(attachPhotosInput.safeParse({ spotId: "nope", photos: [photo] }).success).toBe(false);
    expect(attachPhotosInput.safeParse({ spotId: SPOT, photos: [{ ...photo, width: 0 }] }).success).toBe(false);
    expect(attachPhotosInput.safeParse({ spotId: SPOT, photos: [{ ...photo, width: "big" }] }).success).toBe(false);
    expect(attachPhotosInput.safeParse({ spotId: SPOT, photos: Array(7).fill(photo) }).success).toBe(false);
    expect(attachPhotosInput.safeParse({ spotId: SPOT, photos: [] }).success).toBe(false);
  });
});
