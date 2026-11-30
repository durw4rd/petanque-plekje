import { copy, isTerm, type Term } from "./copy";

/** Copy entries that are phrases for a moment, not words worth looking up. */
const SKIP = new Set(["+ Partie"]);

/**
 * The Lexique's blocks, in the order they show. A term joins the first group with a path that
 * matches where it lives in `copy` ("log" matches log.next; "session.fanny" only that entry), so a
 * new term lands somewhere without extra work. Anything unmatched goes to `FALLBACK`.
 */
const GROUPS: { title: string; paths: string[] }[] = [
  { title: "On the pitch", paths: ["jargon", "session.fanny", "notFound"] },
  { title: "Teams & scores", paths: ["formats", "log.teamA", "log.teamB", "session.won", "session.lost", "session.draw"] },
  { title: "Logging a game", paths: ["log", "carnet"] },
  { title: "Around the app", paths: ["nav", "list", "spot", "addSpot", "reviews", "about", "privacy"] },
  { title: "Small talk", paths: ["auth", "gloss", "letsPlay"] },
];
const FALLBACK = "Around the app";

export type LexiconGroup = { title: string; terms: Term[] };

function collect(value: unknown, path: string, out: { term: Term; path: string }[]) {
  if (isTerm(value)) out.push({ term: value, path });
  else if (Array.isArray(value)) value.forEach((v, i) => collect(v, `${path}.${i}`, out));
  else if (value && typeof value === "object")
    Object.entries(value).forEach(([k, v]) => collect(v, path ? `${path}.${k}` : k, out));
}

const matches = (path: string, prefix: string) => path === prefix || path.startsWith(`${prefix}.`);

/** Index of the first group that claims this path. */
function groupOf(path: string): number {
  const i = GROUPS.findIndex((g) => g.paths.some((p) => matches(path, p)));
  return i === -1 ? GROUPS.findIndex((g) => g.title === FALLBACK) : i;
}

const sortKey = (t: Term) => t.fr.replace(/^(les?|la|l')\s*/i, "").replace(/^[^\p{L}]+/u, "");
const byFrench = (a: Term, b: Term) => sortKey(a).localeCompare(sortKey(b), "fr", { sensitivity: "base" });

/** Each French word once, with the group it belongs to. */
function entries(source: unknown): { term: Term; group: number }[] {
  const all: { term: Term; path: string }[] = [];
  collect(source, "", all);
  const byFr = new Map<string, { term: Term; group: number }>();
  for (const { term, path } of all) {
    if (SKIP.has(term.fr)) continue;
    const group = groupOf(path);
    const prev = byFr.get(term.fr);
    if (!prev) {
      byFr.set(term.fr, { term, group });
      continue;
    }
    // Keep the entry that explains the most, in the earliest group that uses the word.
    byFr.set(term.fr, {
      term: term.note && !prev.term.note ? term : prev.term,
      group: Math.min(prev.group, group),
    });
  }
  return [...byFr.values()];
}

/**
 * Every French Term in `copy`, once each, sorted the French way. Built from the same strings the
 * hints use, so the Lexique on À propos can't drift from the app. Count functions ("3 avis")
 * are skipped; their noun is listed on its own.
 */
export function lexicon(source: unknown = copy): Term[] {
  return entries(source)
    .map((e) => e.term)
    .sort(byFrench);
}

/** The same words in blocks (the game, teams and scores, the app…), alphabetical inside each. */
export function lexiconGroups(source: unknown = copy): LexiconGroup[] {
  const list = entries(source);
  return GROUPS.map((g, i) => ({
    title: g.title,
    terms: list
      .filter((e) => e.group === i)
      .map((e) => e.term)
      .sort(byFrench),
  })).filter((g) => g.terms.length > 0);
}
