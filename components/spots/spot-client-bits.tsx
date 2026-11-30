"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { SpotMap } from "@/components/map/spot-map";
import type { MapStyleKey } from "@/components/map/map-style";
import { Fr } from "@/components/ui/fr";
import { BikeIcon, ShareIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { copy, type Term } from "@/lib/copy";
import type { SpotSummary } from "@/lib/data/spots";
import { bikeMinutes, formatDistance, haversine, type LatLng } from "@/lib/geo";
import { positionOf, resumeIfGranted, useLocation } from "@/lib/location";

export function DistanceChip({ to }: { to: LatLng }) {
  const location = useLocation();
  useEffect(() => {
    resumeIfGranted();
  }, []);
  const position = positionOf(location);
  if (!position) return null;
  const d = haversine(position, to);
  return (
    <span className="inline-flex items-center gap-1.5 text-sm">
      <BikeIcon className="size-4 text-ink-3" />
      <span className="font-medium">{formatDistance(d)}</span>
      <span className="text-ink-3">· {bikeMinutes(d)} min</span>
    </span>
  );
}

/** A round share icon; on browsers without the share sheet it copies the link and says so. */
export function ShareButton({ title, className }: { title: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  const share = async () => {
    const url = window.location.href.split("#")[0];
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
      } catch {}
      return;
    }
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };
  return (
    <span className={cn("relative shrink-0", className)}>
      <button
        type="button"
        onClick={share}
        aria-label={copy.spot.share.en}
        title={copy.spot.share.en}
        className="flex size-11 items-center justify-center rounded-full border border-ink/15 text-ink-2 transition-colors hover:border-ink/30 hover:text-ink"
      >
        <ShareIcon className="size-5" />
      </button>
      <span
        role="status"
        className={cn(
          "pointer-events-none absolute top-full right-0 mt-2 rounded-full bg-ink px-3 py-1 text-xs whitespace-nowrap text-paper transition-opacity",
          copied ? "opacity-100" : "opacity-0",
        )}
      >
        {copied ? copy.spot.linkCopied : ""}
      </span>
    </span>
  );
}

export function SpotMiniMap({
  spot,
  neighbours,
  styleKey,
}: {
  spot: SpotSummary;
  neighbours: SpotSummary[];
  styleKey: MapStyleKey;
}) {
  const router = useRouter();
  return (
    <SpotMap
      spots={[spot, ...neighbours]}
      clubs={[]}
      styleKey={styleKey}
      selectedSlug={spot.slug}
      playedSpotIds={[]}
      userPosition={positionOf(useLocation())}
      onSelect={(slug) => slug && slug !== spot.slug && router.push(`/spots/${slug}`)}
      bottomInset={0}
      className="h-full w-full"
    />
  );
}

/** `count` is a number, or a node that renders one (`<TabCount />`) when it depends on the viewer. */
type Tab = { id: string; label: Term | string; count?: number | ReactNode; content: ReactNode };

/** The small number beside a tab label; nothing for zero. */
export function TabCount({ n }: { n: number }) {
  return n ? <span className="ml-1.5 text-xs text-ink-3">{n}</span> : null;
}

/** Infos / Avis / Parties. The hash (#avis, #parties) deep-links a tab. */
export function SpotTabs({ tabs }: { tabs: Tab[] }) {
  const [active, setActive] = useState(tabs[0].id);
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Read the URL hash after hydration (#avis, #parties), and again when a link on the page
    // changes it ("Rate it" in the header), scrolling the tabs into view.
    const fromHash = window.location.hash.slice(1);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (tabs.some((t) => t.id === fromHash)) setActive(fromHash);
    const onHash = () => {
      // No hash (browser Back from #avis) means the first tab again.
      const id = window.location.hash.slice(1) || tabs[0].id;
      if (!tabs.some((t) => t.id === id)) return;
      setActive(id);
      bar.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [tabs]);
  const pick = (id: string) => {
    setActive(id);
    window.history.replaceState(window.history.state, "", id === tabs[0].id ? window.location.pathname : `#${id}`);
  };
  return (
    <div>
      {/* Anchors for #avis / #parties, so a link to a tab that's already open still scrolls here (no hashchange fires). */}
      {tabs.map((t) => (
        <span key={t.id} id={t.id} aria-hidden className="block" />
      ))}
      <div ref={bar} role="tablist" aria-label="Spot sections" className="sticky top-0 z-10 -mx-4 flex gap-1 border-b border-line bg-paper/95 px-4 backdrop-blur md:-mx-8 md:px-8">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={active === t.id}
            aria-controls={`panel-${t.id}`}
            onClick={() => pick(t.id)}
            className={cn(
              "relative h-12 px-3 text-[15px] font-medium transition-colors",
              active === t.id ? "text-ink" : "text-ink-3 hover:text-ink-2",
            )}
          >
            <Fr term={t.label} />
            {typeof t.count === "number" ? <TabCount n={t.count} /> : t.count}
            <span className={cn("absolute inset-x-3 -bottom-px h-0.5 rounded-full", active === t.id ? "bg-terra" : "bg-transparent")} />
          </button>
        ))}
      </div>
      {tabs.map((t) => (
        <div key={t.id} role="tabpanel" id={`panel-${t.id}`} aria-labelledby={`tab-${t.id}`} hidden={active !== t.id} className="pt-5">
          {t.content}
        </div>
      ))}
    </div>
  );
}
