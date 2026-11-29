import type {
  AanbiederProps,
  DataSourcesConfig,
  Feature,
  Geometry,
  NormalizedClub,
  NormalizedSpot,
  Position,
  ToestelProps,
  VeldProps,
} from "./types";

/** Dutch particles that stay lowercase unless they open the name. */
const PARTICLES = new Set(["van", "de", "der", "den", "het", "'t", "en", "op", "aan", "bij", "in", "ter", "te", "voor"]);

/** Words that describe the pitch itself rather than the place. */
const PITCH_WORDS = /\b(jeu\s*de\s*boules?(baan)?|jeu\s*des\s*boules?(baan)?|petanque(baan)?|boulesbaan)\b/gi;

/** Abbreviations that stay lowercase ("ter hoogte van"). */
const LOWER_ABBREVIATIONS = new Set(["t.h.v.", "nr.", "e.o."]);

const upperFirst = (s: string) => s.charAt(0).toLocaleUpperCase("nl-NL") + s.slice(1);

function titleSegment(segment: string): string {
  const lower = segment.toLocaleLowerCase("nl-NL");
  if (lower.startsWith("ij")) return "IJ" + lower.slice(2);
  return upperFirst(lower);
}

function titleWord(word: string, isFirst: boolean): string {
  const open = word.startsWith("(") ? "(" : "";
  const body = open ? word.slice(1) : word;
  const lower = body.toLocaleLowerCase("nl-NL");
  if (/^\d/.test(body)) return word;
  if (LOWER_ABBREVIATIONS.has(lower)) return open + lower;
  if (!isFirst && !open && PARTICLES.has(lower)) return lower;
  // Initials such as "J.j." become "J.J."; "S.p.v." becomes "S.P.V."
  if (/^([a-z]\.)+$/i.test(body)) return open + body.toLocaleUpperCase("nl-NL");
  return open + body.split("-").map(titleSegment).join("-");
}

export function cleanName(input: string | null | undefined): string {
  if (!input) return "";
  const collapsed = input
    .replace(PITCH_WORDS, " ")
    .replace(/^\s*speelplek\s+/i, "")
    .replace(/\s+/g, " ")
    .trim();
  return collapsed
    .split(" ")
    .map((word, i) => titleWord(word, i === 0))
    .join(" ")
    .replace(/\(\s+/g, "(")
    .replace(/\s+\)/g, ")")
    .replace(/[-–,\s]+$/g, "")
    .trim();
}

export function slugify(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/'/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function positionsOf(geometry: Geometry | null): Position[] {
  if (!geometry) return [];
  switch (geometry.type) {
    case "Point":
      return [geometry.coordinates];
    case "Polygon":
      return geometry.coordinates[0] ?? [];
    case "MultiPolygon":
      return geometry.coordinates.flatMap((poly) => poly[0] ?? []);
  }
}

/** Plain vertex average: good enough for pitches a few metres across. */
export function centroid(geometries: (Geometry | null)[]): { lat: number; lng: number } | null {
  const pts = geometries.flatMap(positionsOf);
  if (pts.length === 0) return null;
  const sum = pts.reduce((acc, [lng, lat]) => ({ lng: acc.lng + lng, lat: acc.lat + lat }), { lng: 0, lat: 0 });
  return { lat: round6(sum.lat / pts.length), lng: round6(sum.lng / pts.length) };
}

const round6 = (n: number) => Math.round(n * 1e6) / 1e6;

function excludedBy(patterns: string[]) {
  const res = patterns.map((p) => new RegExp(p, "i"));
  return (name: string | null | undefined) => !!name && res.some((re) => re.test(name));
}

function groupBy<T, K>(items: T[], key: (item: T) => K): Map<K, T[]> {
  const out = new Map<K, T[]>();
  for (const item of items) {
    const k = key(item);
    const list = out.get(k);
    if (list) list.push(item);
    else out.set(k, [item]);
  }
  return out;
}

/** Public pitches: one spot per playground (`speelplek`), counting its pitches. */
export function normalizeToestellen(
  features: Feature<ToestelProps>[],
  config: Pick<DataSourcesConfig, "excludeNamePatterns" | "pitchActivity">,
): Omit<NormalizedSpot, "slug">[] {
  const isExcluded = excludedBy(config.excludeNamePatterns);
  const relevant = features.filter(
    (f) =>
      f.geometry &&
      f.properties.typeActiviteit?.toLowerCase() === config.pitchActivity.toLowerCase() &&
      !isExcluded(f.properties.naam),
  );

  const groups = groupBy(relevant, (f) =>
    f.properties.ligtInSpeelplekId != null ? `speelplek:${f.properties.ligtInSpeelplekId}` : `toestel:${f.properties.id}`,
  );

  const spots: Omit<NormalizedSpot, "slug">[] = [];
  for (const [sourceKey, group] of groups) {
    const center = centroid(group.map((f) => f.geometry));
    if (!center) continue;
    const first = group[0].properties;
    const name = cleanName(first.speelplekNaam) || cleanName(first.naam) || "Terrain de pétanque";
    spots.push({
      sourceKey,
      kind: "public",
      name,
      ...center,
      pitchCount: group.length,
      surface: null,
      areaM2: null,
      yearBuilt: null,
      raw: group.map((f) => f.properties),
    });
  }
  return spots;
}

/** Sport-park fields: one spot per park, summing area. */
export function normalizeVelden(
  features: Feature<VeldProps>[],
  config: Pick<DataSourcesConfig, "fieldFunction">,
): Omit<NormalizedSpot, "slug">[] {
  const relevant = features.filter(
    (f) => f.geometry && f.properties.sportfunctie?.toLowerCase() === config.fieldFunction.toLowerCase(),
  );
  const groups = groupBy(relevant, (f) =>
    f.properties.ligtInParkId != null ? `park:${f.properties.ligtInParkId}` : `veld:${f.properties.id}`,
  );

  const spots: Omit<NormalizedSpot, "slug">[] = [];
  for (const [sourceKey, group] of groups) {
    const center = centroid(group.map((f) => f.geometry));
    if (!center) continue;
    const props = group.map((f) => f.properties);
    const surfaces = [...new Set(props.map((p) => p.soortOndergrond).filter(Boolean))] as string[];
    const area = props.reduce((sum, p) => sum + (p.oppervlakte ?? 0), 0);
    const years = props.map((p) => p.jaarVanAanleg).filter((y): y is number => y != null);
    spots.push({
      sourceKey,
      kind: "sportpark",
      name: cleanName(props[0].parkNaam) || "Sportpark",
      ...center,
      pitchCount: group.length,
      surface: surfaces.length ? surfaces.join(", ") : null,
      areaM2: area > 0 ? Math.round(area) : null,
      yearBuilt: years.length ? Math.max(...years) : null,
      raw: props,
    });
  }
  return spots;
}

/** Gives every spot a unique slug, keeping slugs already stored in the database. */
export function assignSlugs(
  spots: Omit<NormalizedSpot, "slug">[],
  existing: Map<string, string> = new Map(),
): NormalizedSpot[] {
  const taken = new Set(existing.values());
  return spots.map((spot) => {
    const kept = existing.get(spot.sourceKey);
    if (kept) return { ...spot, slug: kept };
    const base = slugify(spot.name) || "terrain";
    let slug = base;
    if (taken.has(slug)) {
      const suffix = spot.sourceKey.split(":").pop()!.slice(-4);
      slug = `${base}-${suffix}`;
      let n = 2;
      while (taken.has(slug)) slug = `${base}-${suffix}-${n++}`;
    }
    taken.add(slug);
    return { ...spot, slug };
  });
}

export function normalizeWebsite(url: string | null | undefined): string | null {
  if (!url) return null;
  let u = url.trim().replace(/^(https?:\/\/)+(https?:\/\/)/i, "$2");
  if (!/^https?:\/\//i.test(u)) u = `https://${u}`;
  try {
    return new URL(u).toString();
  } catch {
    return null;
  }
}

export function normalizeClubs(
  features: Feature<AanbiederProps>[],
  config: Pick<DataSourcesConfig, "clubSportPattern">,
): NormalizedClub[] {
  const re = new RegExp(config.clubSportPattern, "i");
  return features
    .filter((f) => f.geometry?.type === "Point" && (f.properties.typeSport ?? []).some((s) => re.test(s)))
    .map((f) => {
      const [lng, lat] = (f.geometry as { coordinates: Position }).coordinates;
      const p = f.properties;
      return {
        sourceId: p.id,
        name: p.naamAanbieder?.trim() || "Club",
        facilityName: p.naamSportfaciliteit?.trim() || null,
        website: normalizeWebsite(p.website),
        address: p.adres?.trim() || null,
        postcode: p.postcode?.replace(/\s+/g, "") || null,
        lat: round6(lat),
        lng: round6(lng),
      };
    });
}
