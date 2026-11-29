/**
 * Generates every icon and brand file from the mark geometry in lib/brand/mark.ts.
 * Run: `pnpm icons`
 */
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import opentype from "opentype.js";
import sharp from "sharp";
import { BRAND, markGeometry, markSvg } from "@/lib/brand/mark";

const require = createRequire(import.meta.url);
const root = new URL("../", import.meta.url);
const path = (p: string) => new URL(p, root).pathname;

mkdirSync(path("public/brand"), { recursive: true });
mkdirSync(path("public/icons"), { recursive: true });
mkdirSync(path("assets/fonts"), { recursive: true });

const png = (svg: string, size: number) => sharp(Buffer.from(svg), { density: 384 }).resize(size, size).png().toBuffer();

/** Minimal ICO writer with PNG-encoded entries (supported by all current browsers). */
function ico(images: { size: number; data: Buffer }[]): Buffer {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  const entries: Buffer[] = [];
  let offset = 6 + 16 * images.length;
  for (const { size, data } of images) {
    const e = Buffer.alloc(16);
    e.writeUInt8(size >= 256 ? 0 : size, 0);
    e.writeUInt8(size >= 256 ? 0 : size, 1);
    e.writeUInt8(0, 2);
    e.writeUInt8(0, 3);
    e.writeUInt16LE(1, 4);
    e.writeUInt16LE(32, 6);
    e.writeUInt32LE(data.length, 8);
    e.writeUInt32LE(offset, 12);
    offset += data.length;
    entries.push(e);
  }
  return Buffer.concat([header, ...entries, ...images.map((i) => i.data)]);
}

/** "Plekje" in Fraunces SemiBold, converted to outlines so the wordmark needs no font. */
function wordPath(text: string, size: number) {
  const buf = readFileSync(require.resolve("@fontsource/fraunces/files/fraunces-latin-600-normal.woff"));
  const font = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  const p = font.getPath(text, 0, 0, size, { kerning: true });
  const bb = p.getBoundingBox();
  return { d: p.toPathData(2), bb };
}

async function main() {
  // Bare marks for use in pages and documents.
  writeFileSync(path("public/brand/logo-mark.svg"), markSvg({ variant: "ink", idPrefix: "mi" }));
  writeFileSync(path("public/brand/logo-mark-paper.svg"), markSvg({ variant: "paper", idPrefix: "mp" }));
  writeFileSync(path("public/brand/logo-tile.svg"), markSvg({ variant: "tile", idPrefix: "mt" }));

  // Wordmark lockup: mark + outlined "Plekje".
  const g = markGeometry();
  const word = wordPath("Plekje", 300);
  const markScale = (word.bb.y2 - word.bb.y1 + 10) / g.bounds.height;
  const markW = g.bounds.width * markScale;
  const gapX = 48;
  const wordX = markW + gapX - word.bb.x1;
  const height = Math.max(g.bounds.height * markScale, word.bb.y2 - word.bb.y1);
  const baselineY = height / 2 + (-(word.bb.y1 + word.bb.y2) / 2);
  const width = wordX + word.bb.x2 + 10;
  for (const [name, colour, markVariant] of [
    ["logo-wordmark.svg", BRAND.ink, "ink"],
    ["logo-wordmark-paper.svg", BRAND.paper, "paper"],
  ] as const) {
    const mark = markSvg({ variant: markVariant, idPrefix: `w${markVariant[0]}` })
      .replace(/^<svg[^>]*>/, "")
      .replace(/<\/svg>$/, "");
    writeFileSync(
      path(`public/brand/${name}`),
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(width)} ${Math.ceil(height)}" role="img" aria-label="Plekje">` +
        `<g transform="translate(0 ${((height - g.bounds.height * markScale) / 2).toFixed(2)}) scale(${markScale.toFixed(4)}) translate(${-g.bounds.x} ${-g.bounds.y})">${mark}</g>` +
        `<path transform="translate(${wordX.toFixed(2)} ${baselineY.toFixed(2)})" d="${word.d}" fill="${colour}"/></svg>`,
    );
  }

  // Favicons and app icons.
  writeFileSync(path("app/icon.svg"), markSvg({ variant: "tile", compact: true, idPrefix: "fi" }));
  const compactTile = markSvg({ variant: "tile", compact: true, idPrefix: "ci" });
  writeFileSync(
    path("app/favicon.ico"),
    ico(await Promise.all([16, 32, 48].map(async (size) => ({ size, data: await png(compactTile, size) })))),
  );
  // Apple masks the corners itself, so the touch icon is full-bleed.
  writeFileSync(path("app/apple-icon.png"), await png(markSvg({ variant: "tile", tileRadius: 0, idPrefix: "ap" }), 180));
  const anyTile = markSvg({ variant: "tile", idPrefix: "an" });
  writeFileSync(path("public/icons/icon-192.png"), await png(anyTile, 192));
  writeFileSync(path("public/icons/icon-512.png"), await png(anyTile, 512));
  // Maskable: full-bleed, artwork inside the 80 % safe zone.
  writeFileSync(
    path("public/icons/icon-maskable-512.png"),
    await png(markSvg({ variant: "tile", tileRadius: 0, scale: 0.78, idPrefix: "mk" }), 512),
  );

  // Fonts for next/og (Satori reads WOFF, not WOFF2).
  for (const file of ["fraunces-latin-600-normal.woff", "fraunces-latin-400-italic.woff"]) {
    copyFileSync(require.resolve(`@fontsource/fraunces/files/${file}`), path(`assets/fonts/${file}`));
  }
  copyFileSync(require.resolve("@fontsource/inter/files/inter-latin-500-normal.woff"), path("assets/fonts/inter-latin-500-normal.woff"));

  console.log("Icons written to app/ and public/");
}

main();
