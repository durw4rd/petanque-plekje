import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { skylineSvg } from "@/components/brand/gable-line";
import { BRAND, markSvg } from "@/lib/brand/mark";
import { copy } from "@/lib/copy";

export const ogSize = { width: 1200, height: 630 };

const dataUri = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;

async function fonts() {
  const dir = join(process.cwd(), "assets/fonts");
  const [display, italic, sans] = await Promise.all([
    readFile(join(dir, "fraunces-latin-600-normal.woff")),
    readFile(join(dir, "fraunces-latin-400-italic.woff")),
    readFile(join(dir, "inter-latin-500-normal.woff")),
  ]);
  return [
    { name: "Fraunces", data: display, weight: 600 as const, style: "normal" as const },
    { name: "Fraunces", data: italic, weight: 400 as const, style: "italic" as const },
    { name: "Inter", data: sans, weight: 500 as const, style: "normal" as const },
  ];
}

/** The shared share-card: paper, wordmark, a title, and the canal-house skyline. */
export async function brandCard({ title, subtitle, eyebrow }: { title: string; subtitle?: string; eyebrow?: string }) {
  const mark = dataUri(markSvg({ variant: "ink", idPrefix: "og" }));
  const skyline = dataUri(skylineSvg({ stroke: BRAND.ink, water: BRAND.steel }));
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: BRAND.paper, position: "relative" }}>
        <div style={{ display: "flex", height: 6 }}>
          <div style={{ flex: 1, background: "#2B4C9B" }} />
          <div style={{ flex: 1, background: "#FFFFFF" }} />
          <div style={{ flex: 1, background: "#D9432F" }} />
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 22, padding: "56px 72px 0" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={mark} width={66} height={124} alt="" />
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontFamily: "Fraunces", fontWeight: 600, fontSize: 56, color: BRAND.ink, lineHeight: 1 }}>{copy.appName}</div>
            <div style={{ fontFamily: "Fraunces", fontStyle: "italic", fontSize: 26, color: "#4A5468", marginTop: 6 }}>{copy.tagline}</div>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", padding: "48px 72px 0" }}>
          {eyebrow && (
            <div style={{ fontFamily: "Inter", fontSize: 22, letterSpacing: 3, textTransform: "uppercase", color: BRAND.terracotta }}>{eyebrow}</div>
          )}
          <div style={{ fontFamily: "Fraunces", fontWeight: 600, fontSize: title.length > 28 ? 64 : 80, color: BRAND.ink, lineHeight: 1.05, marginTop: 10, maxWidth: 1000 }}>
            {title}
          </div>
          {subtitle && <div style={{ fontFamily: "Inter", fontSize: 28, color: "#4A5468", marginTop: 18 }}>{subtitle}</div>}
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={skyline} width={1200} height={132} alt="" style={{ position: "absolute", bottom: 0, left: 0 }} />
      </div>
    ),
    { ...ogSize, fonts: await fonts() },
  );
}
