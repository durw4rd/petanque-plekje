import { brandCard, ogSize } from "@/lib/og";

export const size = ogSize;
export const contentType = "image/png";
export const alt = "Plekje: every pétanque pitch in Amsterdam on one map";

export default function Image() {
  return brandCard({
    eyebrow: "Carte · Liste · Carnet",
    title: "Every pétanque pitch in Amsterdam",
    subtitle: "On one map, with a carnet to log your games.",
  });
}
