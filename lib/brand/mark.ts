/**
 * The Plekje mark, "Trois boules": three boules in a column (Amsterdam's three crosses,
 * and a triplette) with grooves that cross as a quiet ×, and a terracotta cochonnet.
 *
 * One geometry feeds both the React component and the static icon files.
 */

export const BRAND = {
  paper: "#F7F3EA",
  ink: "#1F2A44",
  terracotta: "#C8553D",
  gracht: "#2F4F4A",
  steel: "#9AA3AD",
} as const;

export type Circle = { cx: number; cy: number; r: number };
export type MarkGeometry = {
  boules: Circle[];
  jack: Circle;
  /** Two groove paths per boule, already in viewBox coordinates. */
  grooves: string[][];
  grooveWidth: number;
  /** Tight box around the artwork, for use without a tile. */
  bounds: { x: number; y: number; width: number; height: number };
};

const f = (n: number) => Math.round(n * 100) / 100;

/** `compact` drops the grooves and fattens the shapes so the mark survives at 16 px. */
export function markGeometry({ compact = false }: { compact?: boolean } = {}): MarkGeometry {
  const r = compact ? 68 : 64;
  const gap = compact ? 16 : 10;
  const x = 230;
  const top = 256 - (3 * 2 * r + 2 * gap) / 2 + r;
  const boules = [0, 1, 2].map((i) => ({ cx: x, cy: top + i * (2 * r + gap), r }));
  const jack = { cx: x + r + 56, cy: f(top + 2 * (2 * r + gap) + r * 0.52), r: compact ? 30 : 26 };

  const grooves = compact
    ? boules.map(() => [])
    : boules.map(({ cx, cy, r: br }) => {
        const d = br * 0.7071;
        const bow = br * 0.3 * 0.7;
        return [
          `M${f(cx - d)} ${f(cy - d)} Q${f(cx - bow)} ${f(cy + bow)} ${f(cx + d)} ${f(cy + d)}`,
          `M${f(cx + d)} ${f(cy - d)} Q${f(cx + bow)} ${f(cy + bow)} ${f(cx - d)} ${f(cy + d)}`,
        ];
      });

  const pad = 4;
  const minX = x - r - pad;
  const maxX = jack.cx + jack.r + pad;
  const minY = boules[0].cy - r - pad;
  const maxY = Math.max(boules[2].cy + r, jack.cy + jack.r) + pad;

  return {
    boules,
    jack,
    grooves,
    grooveWidth: f(r * 0.1),
    bounds: { x: minX, y: minY, width: f(maxX - minX), height: f(maxY - minY) },
  };
}

export type MarkSvgOptions = {
  /** `tile`: paper boules on a navy rounded square (app icon). `ink` / `paper`: bare mark in that colour. */
  variant?: "tile" | "ink" | "paper";
  compact?: boolean;
  /** Corner radius of the tile in viewBox units; 0 for full-bleed (Apple touch icon, maskable). */
  tileRadius?: number;
  /** Shrinks the artwork inside the tile (maskable icons need an 80 % safe zone). */
  scale?: number;
  idPrefix?: string;
};

/** Builds a standalone SVG string of the mark. */
export function markSvg({
  variant = "tile",
  compact = false,
  tileRadius = 112,
  scale = 1,
  idPrefix = "pk",
}: MarkSvgOptions = {}): string {
  const g = markGeometry({ compact });
  const tile = variant === "tile";
  const boule = variant === "ink" ? BRAND.ink : BRAND.paper;
  const groove = variant === "ink" ? BRAND.paper : BRAND.ink;

  const body = g.boules
    .map((b, i) => {
      const clip = `${idPrefix}-c${i}`;
      const lines = g.grooves[i]
        .map((d) => `<path d="${d}"/>`)
        .join("");
      return (
        `<clipPath id="${clip}"><circle cx="${b.cx}" cy="${b.cy}" r="${b.r}"/></clipPath>` +
        `<circle cx="${b.cx}" cy="${b.cy}" r="${b.r}" fill="${boule}"/>` +
        (lines
          ? `<g clip-path="url(#${clip})" fill="none" stroke="${groove}" stroke-width="${g.grooveWidth}" stroke-linecap="round">${lines}</g>`
          : "")
      );
    })
    .join("");
  const jack = `<circle cx="${g.jack.cx}" cy="${g.jack.cy}" r="${g.jack.r}" fill="${BRAND.terracotta}"/>`;

  if (tile) {
    const t = (256 * (1 - scale)).toFixed(2);
    // Nudge the artwork so its visual centre (column + jack) sits in the middle of the tile.
    const dx = 256 - (g.bounds.x + g.bounds.width / 2);
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">` +
      `<rect width="512" height="512" rx="${tileRadius}" fill="${BRAND.ink}"/>` +
      `<g transform="translate(${t} ${t}) scale(${scale}) translate(${f(dx)} 0)">${body}${jack}</g></svg>`
    );
  }
  const b = g.bounds;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${b.x} ${b.y} ${b.width} ${b.height}">${body}${jack}</svg>`;
}
