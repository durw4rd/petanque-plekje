const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

/** "today", "yesterday", "3 days ago", "last month"… */
export function relativeDay(iso: string | Date, now = new Date()): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((startOf(d) - startOf(now)) / 86_400_000);
  if (Math.abs(days) < 7) return rtf.format(days, "day");
  if (Math.abs(days) < 30) return rtf.format(Math.round(days / 7), "week");
  if (Math.abs(days) < 365) return rtf.format(Math.round(days / 30), "month");
  return rtf.format(Math.round(days / 365), "year");
}

const dateFmt = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short" });
const dateYearFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });
const timeFmt = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Amsterdam" });
const monthFmt = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "Europe/Amsterdam" });

export const formatDate = (d: Date | string, withYear = false) =>
  (withYear ? dateYearFmt : dateFmt).format(typeof d === "string" ? new Date(d) : d);
export const formatTime = (d: Date | string) => timeFmt.format(typeof d === "string" ? new Date(d) : d);
export const formatMonth = (d: Date | string) => monthFmt.format(typeof d === "string" ? new Date(d) : d);

/** "Gravel" → "Gravier": surfaces in the house voice. */
export function surfaceLabel(surface: string | null): string | null {
  if (!surface) return null;
  return surface
    .split(",")
    .map((s) => s.trim())
    .map((s) => ({ Gravel: "Gravel", Grind: "Fine gravel", Zand: "Sand" })[s] ?? s)
    .join(", ");
}
