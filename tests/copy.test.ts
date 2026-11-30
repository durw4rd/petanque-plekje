import { describe, expect, it } from "vitest";
import { copy, isTerm, term, textOf, type Term } from "@/lib/copy";
import { lexicon, lexiconGroups } from "@/lib/lexicon";

function allTerms(value: unknown, out: Term[] = []): Term[] {
  if (isTerm(value)) out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => allTerms(v, out));
  else if (value && typeof value === "object") Object.values(value).forEach((v) => allTerms(v, out));
  return out;
}

describe("French terms", () => {
  const terms = allTerms(copy);

  it("finds the terms in copy", () => {
    expect(terms.length).toBeGreaterThan(30);
  });

  it("every term has French and English", () => {
    for (const t of terms) {
      expect(t.fr.trim(), JSON.stringify(t)).not.toBe("");
      expect(t.en.trim(), JSON.stringify(t)).not.toBe("");
      expect(t.en, `${t.fr} glossed as itself`).not.toBe(t.fr);
    }
  });

  it("the same French always means the same English", () => {
    const seen = new Map<string, string>();
    for (const t of terms) {
      const prev = seen.get(t.fr);
      if (prev) expect(t.en, t.fr).toBe(prev);
      seen.set(t.fr, t.en);
    }
  });

  it("terms are plain objects, so they can be passed to client components", () => {
    for (const t of terms) {
      expect(Object.getPrototypeOf(t)).toBe(Object.prototype);
      expect(Object.values(t).every((v) => typeof v === "string" || v === true)).toBe(true);
    }
  });

  it("count functions return terms", () => {
    expect(copy.reviews.count(1)).toEqual(term("1 avis", "1 review"));
    expect(copy.reviews.count(3)).toEqual(term("3 avis", "3 reviews"));
    expect(copy.log.game(2)).toEqual(term("Partie 2", "Game 2"));
  });

  it("textOf gives the text that shows, for string-only places", () => {
    expect(textOf(copy.nav.carnet)).toBe("Logbook");
    expect(textOf(copy.formats.doublette)).toBe("Doublette");
    expect(textOf("Score")).toBe("Score");
  });

  it("English works as a label: it starts with a capital, a digit or a sign", () => {
    for (const t of terms) expect(t.en, t.fr).toMatch(/^[A-Z0-9+]/);
  });
});

describe("lexicon", () => {
  const list = lexicon();
  const frs = list.map((t) => t.fr);

  it("lists each word once", () => {
    expect(new Set(frs).size).toBe(frs.length);
  });

  it("includes labels and the jargon that only appears in prose", () => {
    for (const fr of ["Carnet", "Jouer ici", "Fanny !", "Doublette", "Cochonnet", "Mène", "Tirer"]) {
      expect(frs).toContain(fr);
    }
  });

  it("keeps the note when a word has one", () => {
    expect(list.find((t) => t.fr === "Fanny !")?.note).toBeTruthy();
  });

  it("is sorted ignoring articles and accents", () => {
    const i = (fr: string) => frs.indexOf(fr);
    expect(i("Les avis")).toBeLessThan(i("Bienvenue"));
    expect(i("Égalité")).toBeLessThan(i("Fanny !"));
  });
});

describe("lexicon groups", () => {
  const groups = lexiconGroups();

  it("puts every word in exactly one group", () => {
    const grouped = groups.flatMap((g) => g.terms.map((t) => t.fr));
    expect(new Set(grouped).size).toBe(grouped.length);
    expect([...grouped].sort()).toEqual(lexicon().map((t) => t.fr).sort());
  });

  it("has no empty group", () => {
    for (const g of groups) expect(g.terms.length, g.title).toBeGreaterThan(0);
  });

  it("files words where you'd look for them", () => {
    const groupOf = (fr: string) => groups.find((g) => g.terms.some((t) => t.fr === fr))?.title;
    expect(groupOf("Cochonnet")).toBe("On the pitch");
    expect(groupOf("Fanny !")).toBe("On the pitch");
    expect(groupOf("Doublette")).toBe("Teams & scores");
    expect(groupOf("Gagné")).toBe("Teams & scores");
    expect(groupOf("Suivant")).toBe("Logging a game");
    expect(groupOf("Carte")).toBe("Around the app");
    expect(groupOf("Bonjour !")).toBe("Small talk");
  });
});
