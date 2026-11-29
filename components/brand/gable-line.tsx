/**
 * A thin line drawing of Amsterdam canal-house gables: stepped, neck, bell, spout and
 * cornice gables, with windows, doors and hoist beams. Generated deterministically.
 */
import { cn } from "@/lib/cn";

type GableType = "stepped" | "neck" | "bell" | "spout" | "cornice";

const B = 112; // baseline (top of the quay)
const r = (n: number) => Math.round(n * 10) / 10;

/** Small seeded PRNG so the skyline is identical on server and client. */
function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function outline(type: GableType, x: number, w: number, h: number, g: number): string {
  const top = B - h;
  const L = x;
  const R = x + w;
  const m = x + w / 2;
  switch (type) {
    case "stepped": {
      const sw = w / 8;
      const sh = g / 4;
      const pts: [number, number][] = [[L, B], [L, top]];
      for (let i = 1; i <= 3; i++) pts.push([L + (i - 1) * sw, top - i * sh], [L + i * sw, top - i * sh]);
      pts.push([L + 3 * sw, top - g], [R - 3 * sw, top - g]);
      for (let i = 3; i >= 1; i--) pts.push([R - i * sw, top - i * sh], [R - (i - 1) * sw, top - i * sh]);
      pts.push([R, top], [R, B]);
      return "M" + pts.map(([a, b]) => `${r(a)} ${r(b)}`).join(" L");
    }
    case "neck": {
      const nl = L + w * 0.27;
      const nr = R - w * 0.27;
      return `M${L} ${B} L${L} ${top} Q${nl} ${top} ${nl} ${r(top - g * 0.5)} L${nl} ${r(top - g * 0.82)} L${r(m)} ${r(top - g)} L${nr} ${r(top - g * 0.82)} L${nr} ${r(top - g * 0.5)} Q${nr} ${top} ${R} ${top} L${R} ${B}`;
    }
    case "bell": {
      const bl = L + w * 0.24;
      const br = R - w * 0.24;
      const shoulder = top - g * 0.62;
      return `M${L} ${B} L${L} ${top} C${r(L + w * 0.18)} ${top} ${r(bl - w * 0.06)} ${r(top - g * 0.2)} ${r(bl)} ${r(shoulder)} Q${r(m)} ${r(top - g * 1.2)} ${r(br)} ${r(shoulder)} C${r(br + w * 0.06)} ${r(top - g * 0.2)} ${r(R - w * 0.18)} ${top} ${R} ${top} L${R} ${B}`;
    }
    case "spout": {
      const sl = L + w * 0.34;
      const sr = R - w * 0.34;
      return `M${L} ${B} L${L} ${top} L${r(sl)} ${r(top - g * 0.7)} L${r(sl)} ${r(top - g)} L${r(sr)} ${r(top - g)} L${r(sr)} ${r(top - g * 0.7)} L${R} ${top} L${R} ${B}`;
    }
    case "cornice": {
      return `M${L} ${B} L${L} ${top} L${L - 1.5} ${top} L${L - 1.5} ${top - 4} L${R + 1.5} ${top - 4} L${R + 1.5} ${top} L${R} ${top} L${R} ${B}`;
    }
  }
}

function details(type: GableType, x: number, w: number, h: number, g: number, rand: () => number): string {
  const top = B - h;
  const cols = w > 40 ? 3 : 2;
  const rows = Math.max(2, Math.floor((h - 18) / 15));
  const ww = w > 40 ? 6 : 7;
  const wh = 8;
  const gapX = (w - cols * ww) / (cols + 1);
  const parts: string[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const wx = x + gapX + col * (ww + gapX);
      const wy = top + 7 + row * 15;
      // Leave room for the door on the ground floor.
      if (row === rows - 1 && col === Math.floor(cols / 2)) continue;
      parts.push(`M${r(wx)} ${r(wy)} h${ww} v${wh} h${-ww} Z`);
    }
  }
  const dw = 7;
  const dx = x + w / 2 - dw / 2;
  parts.push(`M${r(dx)} ${B} v-9 a${dw / 2} ${dw / 2} 0 0 1 ${dw} 0 v9`);
  if (type !== "cornice") {
    // Attic window and the hoist beam (hijsbalk) that every canal house has.
    const ax = x + w / 2;
    const ay = top - g * 0.45;
    parts.push(rand() > 0.5 ? `M${r(ax - 3)} ${r(ay)} h6 v6 h-6 Z` : `M${r(ax + 3)} ${r(ay + 3)} a3 3 0 1 1 -6 0 a3 3 0 1 1 6 0`);
    parts.push(`M${r(ax)} ${r(top - g * 0.72)} h${r(w * 0.14)}`);
  }
  return parts.join(" ");
}

const TYPES: GableType[] = ["stepped", "neck", "bell", "spout", "cornice", "neck", "bell", "stepped"];

function buildSkyline(width: number, seed: number) {
  const rand = rng(seed);
  const houses: { outline: string; details: string }[] = [];
  let x = 2;
  let i = 0;
  while (x < width) {
    const type = TYPES[Math.floor(rand() * TYPES.length)];
    const w = 32 + Math.round(rand() * 16);
    const h = 52 + Math.round(rand() * 24);
    const g = type === "cornice" ? 0 : 22 + Math.round(rand() * 12);
    houses.push({ outline: outline(type, x, w, h, g), details: details(type, x, w, h, g, rand) });
    x += w;
    i++;
    if (i > 60) break;
  }
  return houses;
}

const WIDTH = 1200;
const SKYLINE = buildSkyline(WIDTH, 1613);

type Props = {
  className?: string;
  /** Draw ripples of the gracht under the quay. */
  water?: boolean;
  tone?: "ink" | "paper";
};

export function GableLine({ className, water = true, tone = "ink" }: Props) {
  const stroke = tone === "ink" ? "var(--color-ink)" : "var(--color-paper)";
  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${water ? 132 : 114}`}
      preserveAspectRatio="xMidYMax slice"
      className={cn("block w-full", className)}
      aria-hidden
      fill="none"
      stroke={stroke}
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <g strokeWidth={1.3} opacity={0.55}>
        {SKYLINE.map((h, i) => (
          <path key={i} d={h.outline} />
        ))}
      </g>
      <g strokeWidth={0.9} opacity={0.35}>
        {SKYLINE.map((h, i) => (
          <path key={i} d={h.details} />
        ))}
      </g>
      <path d={`M0 ${B} H${WIDTH}`} strokeWidth={1.3} opacity={0.55} />
      {water && (
        <g stroke="var(--color-steel)" strokeWidth={1.2} opacity={0.7}>
          {[0, 1, 2].map((row) => (
            <path
              key={row}
              d={Array.from({ length: 40 }, (_, k) => {
                const sx = k * 30 + (row % 2) * 15;
                return `M${sx} ${B + 7 + row * 6} h${12 - row * 3}`;
              }).join(" ")}
            />
          ))}
        </g>
      )}
    </svg>
  );
}

/** "× × ×": the three crosses of the Amsterdammertje bollards, as a section divider. */
export function CrossDivider({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-3 text-terra", className)} aria-hidden>
      <span className="h-px flex-1 bg-line" />
      <svg viewBox="0 0 44 10" className="h-2.5 w-11" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
        {[0, 1, 2].map((i) => (
          <path key={i} d={`M${2 + i * 16} 1 l8 8 M${10 + i * 16} 1 l-8 8`} />
        ))}
      </svg>
      <span className="h-px flex-1 bg-line" />
    </div>
  );
}

/** The same skyline as a standalone SVG string (for OG images, where CSS variables don't exist). */
export function skylineSvg({ stroke = "#1F2A44", water = "#9AA3AD", width = WIDTH } = {}) {
  const outlines = SKYLINE.map((h) => `<path d="${h.outline}"/>`).join("");
  const windows = SKYLINE.map((h) => `<path d="${h.details}"/>`).join("");
  const ripples = [0, 1, 2]
    .map(
      (row) =>
        `<path d="${Array.from({ length: 40 }, (_, k) => `M${k * 30 + (row % 2) * 15} ${B + 7 + row * 6} h${12 - row * 3}`).join(" ")}"/>`,
    )
    .join("");
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} 132" fill="none" stroke-linejoin="round" stroke-linecap="round">` +
    `<g stroke="${stroke}" stroke-width="1.3" opacity="0.55">${outlines}<path d="M0 ${B} H${width}"/></g>` +
    `<g stroke="${stroke}" stroke-width="0.9" opacity="0.35">${windows}</g>` +
    `<g stroke="${water}" stroke-width="1.2" opacity="0.7">${ripples}</g></svg>`
  );
}
