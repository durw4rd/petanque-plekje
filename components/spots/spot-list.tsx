"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CrossDivider } from "@/components/brand/gable-line";
import { Fr } from "@/components/ui/fr";
import { BikeIcon, ChevronRight, LocateIcon, PlusIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { copy } from "@/lib/copy";
import type { Club, SpotSummary } from "@/lib/data/spots";
import { surfaceLabel } from "@/lib/format";
import { bikeMinutes, formatDistance, haversine } from "@/lib/geo";
import { positionOf, resumeIfGranted, startWatching, useLocation } from "@/lib/location";
import { RatingBoules } from "./rating-boules";

type Sort = "distance" | "rating" | "name";
type Filter = "gravel" | "rated" | "multi" | "played";

type Props = {
  spots: SpotSummary[];
  clubs: Club[];
  playedSpotIds: string[];
  signedIn: boolean;
};

const PREFS_KEY = "plekje:list-prefs";

export function SpotList({ spots, clubs, playedSpotIds, signedIn }: Props) {
  const location = useLocation();
  const position = positionOf(location);
  const [sort, setSort] = useState<Sort>("distance");
  const [filters, setFilters] = useState<Set<Filter>>(new Set());
  const played = useMemo(() => new Set(playedSpotIds), [playedSpotIds]);

  useEffect(() => {
    resumeIfGranted();
    // One-time restore from sessionStorage after hydration (the server can't know it).
    try {
      const saved = JSON.parse(sessionStorage.getItem(PREFS_KEY) ?? "null");
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (saved?.sort) setSort(saved.sort);
      if (saved?.filters) setFilters(new Set(saved.filters));
    } catch {}
  }, []);

  useEffect(() => {
    sessionStorage.setItem(PREFS_KEY, JSON.stringify({ sort, filters: [...filters] }));
  }, [sort, filters]);

  const toggle = (f: Filter) =>
    setFilters((prev) => {
      const next = new Set(prev);
      if (next.has(f)) next.delete(f);
      else next.add(f);
      return next;
    });

  const rows = useMemo(() => {
    const withDistance = spots.map((s) => ({ spot: s, distance: position ? haversine(position, s) : null }));
    const filtered = withDistance.filter(({ spot }) => {
      if (filters.has("gravel") && !spot.surface) return false;
      if (filters.has("rated") && (spot.avgRating ?? 0) < 4) return false;
      if (filters.has("multi") && spot.pitchCount < 2) return false;
      if (filters.has("played") && !played.has(spot.id)) return false;
      return true;
    });
    const effectiveSort = sort === "distance" && !position ? "name" : sort;
    return filtered.sort((a, b) => {
      if (effectiveSort === "distance") return (a.distance ?? 0) - (b.distance ?? 0);
      if (effectiveSort === "rating")
        return (b.spot.avgRating ?? -1) - (a.spot.avgRating ?? -1) || b.spot.reviewCount - a.spot.reviewCount;
      return (a.spot.stadsdeel ?? "").localeCompare(b.spot.stadsdeel ?? "") || a.spot.name.localeCompare(b.spot.name, "nl");
    });
  }, [spots, position, filters, sort, played]);

  const groupByArea = sort === "name" || (sort === "distance" && !position);

  return (
    <div className="mx-auto max-w-2xl px-4 pt-[calc(1.25rem+env(safe-area-inset-top))] pb-10 md:px-8 md:pt-10 md:pb-12">
      <header>
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
          <h1 className="text-[2rem] leading-none font-semibold">
            <Fr term={copy.list.title} />
          </h1>
          <Link
            href="/terrain/nouveau"
            className="flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-ink/15 bg-card pr-3.5 pl-2.5 text-sm font-medium text-ink-2 hover:border-ink/30 hover:text-ink"
          >
            <PlusIcon className="size-4 text-terra" />
            {copy.addSpot.short}
          </Link>
        </div>
        <p className="mt-2 text-sm text-ink-2">{copy.list.subtitle(spots.length)}</p>
        <div className="tricolore mt-4 w-16 rounded-full" />
      </header>

      {!position && (
        <button
          type="button"
          onClick={startWatching}
          className="mt-5 flex w-full items-center gap-3 rounded-2xl border border-dashed border-ink/20 bg-card px-4 py-3 text-left text-sm text-ink-2 hover:border-ink/40"
        >
          <LocateIcon className={cn("size-5 text-terra", location.status === "locating" && "animate-pulse")} />
          <span className="flex-1">
            {location.status === "locating"
              ? copy.map.locating
              : location.status === "denied"
                ? copy.map.locationDenied
                : copy.list.enableLocation}
          </span>
        </button>
      )}

      {/* One row on any phone: the chips scroll sideways under a fade, the sort stays pinned on the right. */}
      <div className="mt-5 flex items-center gap-2">
        <div
          className="-ml-4 flex min-w-0 flex-1 gap-2 overflow-x-auto pr-6 pl-4 [scrollbar-width:none] [mask-image:linear-gradient(to_right,#000_calc(100%-1.5rem),transparent)] md:-ml-8 md:pl-8 [&::-webkit-scrollbar]:hidden"
          role="group"
          aria-label="Filters"
        >
          {(["gravel", "rated", "multi", ...(signedIn ? (["played"] as const) : [])] as Filter[]).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => toggle(f)}
              aria-pressed={filters.has(f)}
              className={cn(
                "h-9 shrink-0 rounded-full border px-3.5 text-sm whitespace-nowrap transition-colors",
                filters.has(f) ? "border-ink bg-ink text-paper" : "border-line bg-card text-ink-2 hover:border-ink/30",
              )}
            >
              {copy.list.filters[f]}
            </button>
          ))}
        </div>
        <label className="flex shrink-0 items-center gap-2 text-sm text-ink-3">
          <span className="sr-only md:not-sr-only">{copy.list.sortBy}</span>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as Sort)}
            className="h-9 rounded-full border border-line bg-card pl-3.5 text-sm text-ink"
          >
            <option value="distance">{copy.list.sort.distance}</option>
            <option value="rating">{copy.list.sort.rating}</option>
            <option value="name">{copy.list.sort.name}</option>
          </select>
        </label>
      </div>

      {rows.length === 0 ? (
        <div className="mt-12 text-center">
          <p className="font-display text-lg italic text-ink-2">{copy.list.empty}</p>
          <button type="button" onClick={() => setFilters(new Set())} className="mt-3 text-sm font-medium text-terra">
            {copy.list.clear}
          </button>
          <AddSpotLink className="mt-8" />
        </div>
      ) : (
        <>
        <ul className="mt-5 flex flex-col gap-2.5">
          {rows.map(({ spot, distance }, i) => {
            const area = spot.stadsdeel ?? "Amsterdam";
            const newGroup = groupByArea && (i === 0 || rows[i - 1].spot.stadsdeel !== spot.stadsdeel);
            return (
              <li key={spot.id}>
                {newGroup && (
                  <h2 className="mt-4 mb-2 text-[11px] font-medium tracking-[0.16em] text-ink-3 uppercase first:mt-0">{area}</h2>
                )}
                <SpotCard spot={spot} distance={distance} played={played.has(spot.id)} />
              </li>
            );
          })}
        </ul>
          <AddSpotLink className="mt-4" />
        </>
      )}

      {clubs.length > 0 && (
        <section className="mt-12">
          <CrossDivider />
          <h2 className="mt-8 text-2xl font-semibold">
            <Fr term={copy.list.clubs} />
          </h2>
          <p className="mt-1 text-sm text-ink-2">{copy.list.clubsHelp}</p>
          <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {clubs.map((club) => (
              <li key={club.id} className="rounded-2xl border border-line bg-card p-4">
                <p className="font-medium">{club.name}</p>
                {club.facilityName && club.facilityName !== club.name && (
                  <p className="text-sm text-ink-2">{club.facilityName}</p>
                )}
                {club.address && <p className="text-sm text-ink-3">{club.address}</p>}
                {club.website && (
                  <a
                    href={club.website}
                    target="_blank"
                    rel="noopener"
                    className="mt-2 inline-block text-sm font-medium text-gracht underline decoration-gracht/30 underline-offset-4"
                  >
                    {new URL(club.website).hostname.replace(/^www\./, "")}
                  </a>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** Dashed card under the list: the way in for pitches the city's data misses. */
function AddSpotLink({ className }: { className?: string }) {
  return (
    <Link
      href="/terrain/nouveau"
      className={cn(
        "flex items-center justify-center gap-2 rounded-2xl border border-dashed border-ink/25 px-4 py-4 text-sm font-medium text-ink-2 hover:border-ink/45 hover:text-ink",
        className,
      )}
    >
      <PlusIcon className="size-4" />
      {copy.addSpot.cta}
    </Link>
  );
}

function SpotCard({ spot, distance, played }: { spot: SpotSummary; distance: number | null; played: boolean }) {
  return (
    <Link
      href={`/spots/${spot.slug}`}
      className="group flex items-center gap-3 rounded-2xl border border-line bg-card p-4 transition-colors hover:border-ink/25 active:bg-paper-2"
    >
      <span
        className={cn(
          "flex size-11 shrink-0 items-center justify-center rounded-full bg-paper-2 font-display text-lg font-semibold",
          played && "ring-2 ring-ink ring-offset-2 ring-offset-card",
        )}
        aria-hidden
      >
        {spot.pitchCount}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium text-ink">{spot.name}</span>
        <span className="mt-0.5 block truncate text-sm text-ink-3">
          {[spot.buurt, spot.surface && surfaceLabel(spot.surface)].filter(Boolean).join(" · ")}
        </span>
        <span className="mt-1.5 flex items-center gap-2 text-xs text-ink-3">
          <RatingBoules value={spot.avgRating} />
          {spot.reviewCount > 0 && (
            <span>
              <Fr term={copy.reviews.count(spot.reviewCount)} />
            </span>
          )}
          {played && <span className="text-ink">· Played</span>}
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1 text-right">
        {distance != null && (
          <>
            <span className="text-sm font-medium">{formatDistance(distance)}</span>
            <span className="flex items-center gap-1 text-xs text-ink-3">
              <BikeIcon className="size-3.5" />
              {bikeMinutes(distance)} min
            </span>
          </>
        )}
        <ChevronRight className="size-4 text-ink-3 transition-transform group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
}
