import { copy, isTerm, type Term } from "./copy";

/** Copy entries that are phrases for a moment, not words worth looking up. */
const SKIP = new Set(["+ Partie"]);

function collect(value: unknown, out: Term[]) {
  if (isTerm(value)) out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => collect(v, out));
  else if (value && typeof value === "object") Object.values(value).forEach((v) => collect(v, out));
}

/**
 * Every French Term in `copy`, once each, sorted the French way. Built from the same strings the
 * hints use, so the Lexique on À propos can't drift from the app. Count functions ("3 avis")
 * are skipped; their noun is listed on its own.
 */
export function lexicon(source: unknown = copy): Term[] {
  const all: Term[] = [];
  collect(source, all);
  const byFr = new Map<string, Term>();
  for (const t of all) {
    if (SKIP.has(t.fr)) continue;
    const prev = byFr.get(t.fr);
    // Keep the entry that explains the most.
    if (!prev || (t.note && !prev.note)) byFr.set(t.fr, t);
  }
  const key = (t: Term) => t.fr.replace(/^(les?|la|l')\s*/i, "").replace(/^[^\p{L}]+/u, "");
  return [...byFr.values()].sort((a, b) => key(a).localeCompare(key(b), "fr", { sensitivity: "base" }));
}
