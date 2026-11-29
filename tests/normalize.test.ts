import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  assignSlugs,
  cleanName,
  normalizeClubs,
  normalizeToestellen,
  normalizeVelden,
  normalizeWebsite,
  slugify,
} from "@/lib/amsterdam/normalize";
import { DEFAULT_DATA_SOURCES } from "@/lib/amsterdam/types";

const fixture = (name: string) => JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), "utf8"));

describe("cleanName", () => {
  it("lowercases Dutch particles after the first word", () => {
    expect(cleanName("Van 'T Hofflaan Speel En Sportplein")).toBe("Van 't Hofflaan Speel en Sportplein");
  });
  it("strips pitch words and trailing whitespace", () => {
    expect(cleanName("Weesperzijde 129 Jeu De Boules")).toBe("Weesperzijde 129");
    expect(cleanName("Krugerplein ")).toBe("Krugerplein");
  });
  it("capitalises hyphenated parts, parentheses and initials", () => {
    expect(cleanName("Sportpark Tuindorp-oostzaan")).toBe("Sportpark Tuindorp-Oostzaan");
    expect(cleanName("Baroniestraat 5 (parkje)")).toBe("Baroniestraat 5 (Parkje)");
    expect(cleanName("J.j. Cremerplein 52")).toBe("J.J. Cremerplein 52");
    expect(cleanName("Pieter Vlamingstraat T.h.v. 26")).toBe("Pieter Vlamingstraat t.h.v. 26");
  });
  it("drops the redundant 'Speelplek' prefix", () => {
    expect(cleanName("Speelplek Texelplein")).toBe("Texelplein");
    expect(cleanName("Speelplek van der Pekplein")).toBe("Van der Pekplein");
  });
  it("keeps the IJ digraph capitalised", () => {
    expect(cleanName("ijburglaan")).toBe("IJburglaan");
  });
});

describe("slugify", () => {
  it("removes accents and apostrophes", () => {
    expect(slugify("Van 't Hofflaan Pétanque")).toBe("van-t-hofflaan-petanque");
  });
});

describe("normalizeToestellen (live fixture)", () => {
  const features = fixture("speeltoestellen-jdb.geojson").features;
  const spots = normalizeToestellen(features, DEFAULT_DATA_SOURCES);

  it("drops the mislabelled bouldering wall", () => {
    expect(features.some((f: { properties: { naam: string } }) => /boulder/i.test(f.properties.naam))).toBe(true);
    const allNames = spots.flatMap((s) => (s.raw as { naam: string }[]).map((r) => r.naam));
    expect(allNames.some((n) => /boulder/i.test(n))).toBe(false);
  });

  it("groups pitches by playground", () => {
    const total = spots.reduce((sum, s) => sum + s.pitchCount, 0);
    expect(total).toBe(features.length - 1);
    expect(spots.length).toBeLessThan(total);
    expect(spots.find((s) => s.name === "Krugerplein")?.pitchCount).toBe(2);
  });

  it("finds known spots inside Amsterdam's bounds", () => {
    const lutma = spots.find((s) => s.name === "Lutmastraat");
    expect(lutma).toBeDefined();
    for (const s of spots) {
      expect(s.lat).toBeGreaterThan(52.27);
      expect(s.lat).toBeLessThan(52.44);
      expect(s.lng).toBeGreaterThan(4.72);
      expect(s.lng).toBeLessThan(5.08);
    }
  });
});

describe("normalizeVelden (live fixture)", () => {
  const spots = normalizeVelden(fixture("velden-jdb.geojson").features, DEFAULT_DATA_SOURCES);
  it("makes one spot per sport park", () => {
    const tuindorp = spots.find((s) => s.name.startsWith("Sportpark Tuindorp"));
    expect(tuindorp?.pitchCount).toBe(4);
    expect(tuindorp?.surface).toBe("Gravel");
    expect(tuindorp?.areaM2).toBe(198 + 188 + 178 + 477);
    expect(spots.every((s) => s.kind === "sportpark")).toBe(true);
  });
});

describe("assignSlugs", () => {
  it("keeps existing slugs and de-duplicates new ones", () => {
    const base = { kind: "public" as const, lat: 0, lng: 0, pitchCount: 1, surface: null, areaM2: null, yearBuilt: null, raw: {} };
    const out = assignSlugs(
      [
        { ...base, sourceKey: "speelplek:1", name: "Merwedeplein" },
        { ...base, sourceKey: "speelplek:22222", name: "Merwedeplein" },
        { ...base, sourceKey: "speelplek:3", name: "Renamed" },
      ],
      new Map([["speelplek:3", "old-slug"]]),
    );
    expect(out.map((s) => s.slug)).toEqual(["merwedeplein", "merwedeplein-2222", "old-slug"]);
  });

  it("gives a community pitch a slug that doesn't collide with a city pitch", () => {
    const base = { kind: "public" as const, lat: 0, lng: 0, pitchCount: 1, surface: null, areaM2: null, yearBuilt: null, raw: {} };
    const [spot] = assignSlugs(
      [{ ...base, sourceKey: "community:6f1c2b8e-1a2b-4c3d-8e9f-0a1b2c3dbeef", name: "Westerpark" }],
      new Map([
        ["park:1", "westerpark"],
        ["speelplek:9", "westerpark-beef"],
      ]),
    );
    expect(spot.slug).toBe("westerpark-beef-2");
  });
});

describe("clubs", () => {
  it("normalises websites", () => {
    expect(normalizeWebsite("www.jbcdemeteoor.nl")).toBe("https://www.jbcdemeteoor.nl/");
    expect(normalizeWebsite("https://https://www.ajax.nl")).toBe("https://www.ajax.nl/");
    expect(normalizeWebsite(null)).toBeNull();
  });
  it("keeps only pétanque providers", () => {
    const clubs = normalizeClubs(fixture("aanbieders-jdb.geojson").features, DEFAULT_DATA_SOURCES);
    expect(clubs.map((c) => c.name)).toContain("Bohemiens de Petanque");
  });
});
