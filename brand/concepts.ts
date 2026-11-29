/**
 * Draws the three logo concepts as SVG and a preview sheet.
 * Run: `pnpm tsx brand/concepts.ts` → writes brand/concepts/*.svg, *.png and index.html
 */
import { mkdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";

export const C = {
  paper: "#F7F3EA",
  ink: "#1F2A44",
  terracotta: "#C8553D",
  gracht: "#2F4F4A",
  steel: "#9AA3AD",
  steelLight: "#DCE1E6",
};

const f = (n: number) => Math.round(n * 100) / 100;

/** A boule: a disc with two bowed grooves that cross as a subtle ×. */
export function boule(cx: number, cy: number, r: number, fill: string, groove: string, opts: { grooves?: boolean; id: string }) {
  const d = r * 0.7071;
  const bow = r * 0.3;
  const sw = r * 0.1;
  const clip = `clip-${opts.id}`;
  const grooves = opts.grooves === false
    ? ""
    : `<g clip-path="url(#${clip})" fill="none" stroke="${groove}" stroke-width="${f(sw)}" stroke-linecap="round">
      <path d="M${f(cx - d)} ${f(cy - d)} Q${f(cx - bow * 0.7)} ${f(cy + bow * 0.7)} ${f(cx + d)} ${f(cy + d)}"/>
      <path d="M${f(cx + d)} ${f(cy - d)} Q${f(cx + bow * 0.7)} ${f(cy + bow * 0.7)} ${f(cx - d)} ${f(cy + d)}"/>
    </g>`;
  return `<defs><clipPath id="${clip}"><circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}"/></clipPath></defs>
    <circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" fill="${fill}"/>${grooves}`;
}

/* ---------------- Concept A: Trois boules ---------------- */
export function conceptA({ tile = true, small = false } = {}) {
  const r = small ? 68 : 64;
  const gap = small ? 16 : 10;
  const x = 230;
  const total = 3 * 2 * r + 2 * gap;
  const top = 256 - total / 2 + r;
  const fill = tile ? C.paper : C.ink;
  const groove = tile ? C.ink : C.paper;
  const balls = [0, 1, 2]
    .map((i) => boule(x, top + i * (2 * r + gap), r, fill, groove, { grooves: !small, id: `a${i}${tile ? "t" : ""}${small ? "s" : ""}` }))
    .join("");
  const jack = `<circle cx="${x + r + 56}" cy="${f(top + 2 * (2 * r + gap) + r * 0.52)}" r="${small ? 30 : 26}" fill="${C.terracotta}"/>`;
  const bg = tile ? `<rect width="512" height="512" rx="112" fill="${C.ink}"/>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${bg}${balls}${jack}</svg>`;
}

/* ---------------- Concept B: Gable with a boule window ---------------- */
export function conceptB({ tile = true } = {}) {
  // A stepped canal-house gable (trapgevel): four steps a side and a narrow crown.
  const left = 150, right = 362, base = 448, stepW = 26, stepH = 44, shoulder = 250;
  const pts: [number, number][] = [[left, base], [left, shoulder]];
  for (let i = 1; i <= 3; i++) {
    pts.push([left + (i - 1) * stepW + stepW, shoulder - (i - 1) * stepH]);
    pts.push([left + i * stepW, shoulder - i * stepH]);
  }
  const crownL = left + 3 * stepW + 8, crownR = right - 3 * stepW - 8, crownTop = shoulder - 3 * stepH - 40;
  pts.push([crownL, shoulder - 3 * stepH], [crownL, crownTop], [crownR, crownTop], [crownR, shoulder - 3 * stepH]);
  for (let i = 3; i >= 1; i--) {
    pts.push([right - i * stepW, shoulder - i * stepH]);
    pts.push([right - (i - 1) * stepW - stepW, shoulder - (i - 1) * stepH]);
  }
  pts.push([right, shoulder], [right, base]);
  const cleaned = pts.filter((p, i) => i === 0 || p[0] !== pts[i - 1][0] || p[1] !== pts[i - 1][1]);
  const gable = `<path d="M${cleaned.map((p) => p.join(" ")).join(" L")} Z" fill="${C.terracotta}"/>`;
  const window = boule(256, 214, 46, C.paper, C.ink, { id: `b${tile ? "t" : ""}` });
  const panes = [0, 1].map((i) => `<rect x="${196 + i * 72}" y="296" width="48" height="58" rx="4" fill="${tile ? C.ink : C.paper}" opacity="0.9"/>`).join("");
  const door = `<path d="M228 448 V398 a28 28 0 0 1 56 0 V448 Z" fill="${tile ? C.ink : C.paper}"/>`;
  const bg = tile ? `<rect width="512" height="512" rx="112" fill="${C.ink}"/>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${bg}${gable}${window}${panes}${door}</svg>`;
}

/* ---------------- Concept C: Bridge arch + reflection = boule ---------------- */
export function conceptC({ tile = true } = {}) {
  const water = tile ? C.steelLight : C.steel;
  const cx = 256, cy = 262, r = 96;
  const deckTop = cy - r - 40;
  // Brick bridge: a deck with a semicircular opening resting on the waterline.
  const bridge = `<path d="M72 ${deckTop} H440 V${cy} H${cx + r} A${r} ${r} 0 0 0 ${cx - r} ${cy} H72 Z" fill="${C.terracotta}"/>`;
  const rail = `<rect x="72" y="${deckTop - 22}" width="368" height="10" rx="5" fill="${tile ? C.paper : C.ink}"/>` +
    [0, 1, 2, 3, 4, 5, 6].map((i) => `<rect x="${f(84 + i * 55.5)}" y="${deckTop - 18}" width="8" height="18" fill="${tile ? C.paper : C.ink}"/>`).join("");
  // Reflection: the arch mirrored in the canal as ripples, closing the circle.
  const ripples = [0, 1, 2, 3]
    .map((i) => {
      const y = cy + 16 + i * 22;
      const half = Math.sqrt(Math.max(r * r - (y - cy) ** 2, 0));
      return `<line x1="${f(cx - half + 6)}" y1="${y}" x2="${f(cx + half - 6)}" y2="${y}" stroke="${water}" stroke-width="11" stroke-linecap="round" opacity="${1 - i * 0.15}"/>`;
    })
    .join("");
  const banks = `<line x1="72" y1="${cy + 4}" x2="${cx - r - 14}" y2="${cy + 4}" stroke="${water}" stroke-width="6" stroke-linecap="round" opacity="0.6"/>` +
    `<line x1="${cx + r + 14}" y1="${cy + 4}" x2="440" y2="${cy + 4}" stroke="${water}" stroke-width="6" stroke-linecap="round" opacity="0.6"/>`;
  const bg = tile ? `<rect width="512" height="512" rx="112" fill="${C.ink}"/>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${bg}${rail}${bridge}${banks}${ripples}</svg>`;
}

async function main() {
  const out = new URL("./concepts/", import.meta.url);
  mkdirSync(out, { recursive: true });
  const concepts = {
    a: { title: "A · Trois boules", note: "Three boules in a column, echoing the three crosses of Amsterdam's arms (and a triplette). Their grooves cross as a quiet ×; a terracotta cochonnet sits beside them.", tile: conceptA(), plain: conceptA({ tile: false }), small: conceptA({ small: true }) },
    b: { title: "B · Gevel", note: "A stepped canal-house gable in brick terracotta, with a boule as its round attic window.", tile: conceptB(), plain: conceptB({ tile: false }), small: conceptB() },
    c: { title: "C · Brug", note: "A brick canal-bridge whose arch and its reflection in the water close into a circle: the bridge and the gracht make the boule.", tile: conceptC(), plain: conceptC({ tile: false }), small: conceptC() },
  };

  for (const [key, c] of Object.entries(concepts)) {
    writeFileSync(new URL(`${key}-tile.svg`, out), c.tile);
    writeFileSync(new URL(`${key}-plain.svg`, out), c.plain);
    await sharp(Buffer.from(c.tile)).resize(256, 256).png().toFile(new URL(`${key}-tile.png`, out).pathname);
  }

  const card = (key: string, c: (typeof concepts)["a"]) => `
  <section class="card">
    <h2>${c.title}</h2>
    <p class="note">${c.note}</p>
    <div class="row">
      <div class="icon big">${c.tile}</div>
      <div class="stack">
        <div class="sizes">
          <div class="icon s64">${c.small}</div>
          <div class="icon s32">${c.small}</div>
          <div class="icon s16">${c.small}</div>
        </div>
        <div class="tab"><span class="fav">${c.small}</span>Plekje · pétanque à Amsterdam</div>
      </div>
    </div>
    <div class="lockup">
      <div class="mark">${c.plain}</div>
      <div><div class="word">Plekje</div><div class="tag">pétanque à Amsterdam</div></div>
    </div>
    <div class="phone">
      <div class="phone-bar"><span class="mini">${c.plain}</span><span class="word-sm">Plekje</span></div>
      <div class="hair"></div>
    </div>
    <p class="pick">Option ${key.toUpperCase()}</p>
  </section>`;

  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Plekje logo options</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,500;0,9..144,600;1,9..144,400&family=Inter:wght@400;500&display=swap" rel="stylesheet">
<style>
  :root { --paper:${C.paper}; --ink:${C.ink}; --terra:${C.terracotta}; --gracht:${C.gracht}; --steel:${C.steel}; }
  * { box-sizing: border-box; }
  body { margin:0; background:var(--paper); color:var(--ink); font-family: Inter, system-ui, sans-serif; }
  header { padding: 28px 24px 8px; }
  h1 { font-family: Fraunces, serif; font-weight:600; font-size: 30px; margin:0; letter-spacing:-0.01em; }
  header p { margin:6px 0 0; color:#4a5468; }
  main { display:grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap:20px; padding: 20px 24px 40px; }
  .card { background:#fff; border:1px solid #e6dfd0; border-radius:20px; padding:20px; }
  h2 { font-family: Fraunces, serif; font-weight:600; font-size:22px; margin:0 0 6px; }
  .note { margin:0 0 16px; font-size:14px; line-height:1.45; color:#4a5468; min-height:60px; }
  .row { display:flex; gap:16px; align-items:center; }
  .icon svg { display:block; width:100%; height:100%; }
  .big { width:140px; height:140px; border-radius:31px; box-shadow: 0 8px 24px rgba(31,42,68,.18); overflow:hidden; }
  .stack { display:flex; flex-direction:column; gap:12px; }
  .sizes { display:flex; gap:10px; align-items:end; }
  .s64 { width:64px; height:64px; } .s32 { width:32px; height:32px; } .s16 { width:16px; height:16px; }
  .tab { display:flex; align-items:center; gap:6px; font-size:11px; background:#eceae4; border-radius:8px 8px 0 0; padding:6px 10px; max-width: 170px; white-space:nowrap; overflow:hidden; }
  .fav { width:16px; height:16px; flex:none; } .fav svg { width:16px; height:16px; display:block; }
  .lockup { display:flex; align-items:center; gap:14px; margin-top:20px; padding:16px; background:var(--paper); border-radius:14px; }
  .mark { width:64px; height:64px; flex:none; } .mark svg { width:64px; height:64px; display:block; }
  .word { font-family: Fraunces, serif; font-weight:600; font-size:36px; line-height:1; letter-spacing:-0.02em; }
  .tag { font-family: Fraunces, serif; font-style: italic; font-weight:400; font-size:15px; color:#4a5468; margin-top:4px; }
  .phone { margin-top:14px; border:1px solid #e6dfd0; border-radius:14px; overflow:hidden; background:var(--paper); }
  .phone-bar { display:flex; align-items:center; gap:8px; padding:10px 12px; }
  .mini { width:28px; height:28px; } .mini svg { width:28px; height:28px; display:block; }
  .word-sm { font-family: Fraunces, serif; font-weight:600; font-size:20px; }
  .hair { height:2px; background: linear-gradient(90deg, #2B4C9B 0 33.3%, #fff 33.3% 66.6%, #D9432F 66.6% 100%); }
  .pick { margin:14px 0 0; font-weight:500; font-size:13px; color: var(--terra); letter-spacing:.06em; text-transform:uppercase; }
</style></head><body>
<header><h1>Plekje · logo options</h1><p>Each shown as the app icon, at favicon sizes, as a wordmark lockup, and in the app header.</p></header>
<main>${Object.entries(concepts).map(([k, c]) => card(k, c)).join("")}</main>
</body></html>`;
  writeFileSync(new URL("index.html", out), html);
  console.log("wrote", out.pathname);
}

main();
