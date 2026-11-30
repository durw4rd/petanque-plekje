"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Wordmark } from "@/components/brand/wordmark";
import { SpotSheet } from "@/components/spots/spot-sheet";
import { LocateIcon, PlusIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { copy } from "@/lib/copy";
import type { Club, SpotSummary } from "@/lib/data/spots";
import { haversine } from "@/lib/geo";
import { positionOf, resumeIfGranted, startWatching, useLocation } from "@/lib/location";
import type { MapStyleKey } from "./map-style";
import { SpotMap, type SpotMapHandle } from "./spot-map";

type Props = {
  spots: SpotSummary[];
  clubs: Club[];
  styleKey: MapStyleKey;
  playedSpotIds: string[];
  loggingEnabled: boolean;
};

const DESKTOP = "(min-width: 768px)";
function subscribeDesktop(cb: () => void) {
  const mq = window.matchMedia(DESKTOP);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}

export function MapExplorer({ spots, clubs, styleKey, playedSpotIds, loggingEnabled }: Props) {
  const params = useSearchParams();
  const [selected, setSelected] = useState<string | null>(() => params.get("spot"));
  const location = useLocation();
  const position = positionOf(location);
  const mapRef = useRef<SpotMapHandle>(null);
  const desktop = useSyncExternalStore(subscribeDesktop, () => window.matchMedia(DESKTOP).matches, () => false);
  // Room the bottom sheet takes on phones, so a selected pitch is centred above it.
  const inset = desktop ? 40 : 360;

  useEffect(() => {
    resumeIfGranted();
  }, []);

  // Mirror the selection in the URL (?spot=slug) so a pitch can be shared, without a navigation.
  const select = useCallback((slug: string | null) => {
    setSelected(slug);
    const url = new URL(window.location.href);
    if (slug) url.searchParams.set("spot", slug);
    else url.searchParams.delete("spot");
    window.history.replaceState(window.history.state, "", url);
  }, []);

  const spot = useMemo(() => spots.find((s) => s.slug === selected) ?? null, [spots, selected]);
  const distance = spot && position ? haversine(position, spot) : null;

  // Fly to the user the first time we learn where they are, if no spot is selected.
  const flewToUser = useRef(false);
  useEffect(() => {
    if (position && !flewToUser.current && !selected && location.status === "ok") {
      flewToUser.current = true;
      if (Date.now() - location.at < 60_000) mapRef.current?.flyTo(position, 14);
    }
  }, [position, selected, location]);

  const onLocate = () => {
    if (position) mapRef.current?.flyTo(position, 15);
    else startWatching();
  };

  return (
    <div className="absolute inset-0 overflow-hidden bg-[#f3ede1]">
      <SpotMap
        ref={mapRef}
        spots={spots}
        clubs={clubs}
        styleKey={styleKey}
        selectedSlug={selected}
        playedSpotIds={playedSpotIds}
        userPosition={position}
        onSelect={select}
        bottomInset={inset}
        className="absolute inset-0"
      />

      <header className="safe-top pointer-events-none absolute inset-x-0 top-0 z-10 md:hidden">
        <div className="pointer-events-auto relative mx-3 mt-3 flex items-center justify-between overflow-hidden rounded-2xl border border-line/70 bg-paper/90 py-2.5 pr-3 pl-3 shadow-float backdrop-blur-md">
          <Wordmark size="sm" tagline />
          <span className="text-right text-xs leading-tight text-ink-3">{copy.list.subtitle(spots.length)}</span>
          <span className="tricolore absolute inset-x-0 bottom-0" aria-hidden />
        </div>
      </header>

      <div
        className={cn(
          "absolute right-3 z-10 flex flex-col items-end gap-2 transition-[bottom] duration-300 md:right-5 md:bottom-6",
          "bottom-[calc(5.5rem+env(safe-area-inset-bottom))]",
          spot && "max-md:pointer-events-none max-md:opacity-0",
        )}
        // Hidden behind the pitch card on phones: out of the tab order too, not just invisible.
        inert={Boolean(spot) && !desktop}
      >
        <Link
          href="/terrain/nouveau"
          className="flex h-10 items-center gap-1.5 rounded-full border border-line bg-card pr-3.5 pl-2.5 text-sm font-medium text-ink-2 shadow-float transition-colors hover:bg-paper hover:text-ink"
        >
          <PlusIcon className="size-4 text-terra" />
          {copy.addSpot.short}
        </Link>
        {location.status === "denied" && (
          <p className="max-w-56 rounded-xl bg-card px-3 py-2 text-xs text-ink-2 shadow-float">{copy.map.locationDenied}</p>
        )}
        <button
          type="button"
          onClick={onLocate}
          className={cn(
            "flex h-12 items-center gap-2 rounded-full border border-line bg-card pr-4 pl-3 text-sm font-medium shadow-float transition-colors hover:bg-paper",
            position && "text-terra",
          )}
          aria-label={copy.map.nearMe}
        >
          <LocateIcon className={cn("size-5", location.status === "locating" && "animate-pulse")} />
          {location.status === "locating" ? copy.map.locating : copy.map.nearMe}
        </button>
      </div>

      <SpotSheet spot={spot} distance={distance} loggingEnabled={loggingEnabled} onClose={() => select(null)} />
    </div>
  );
}
