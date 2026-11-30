"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { addSpot } from "@/app/(main)/terrain/actions";
import type { MapStyleKey } from "@/components/map/map-style";
import { SpotMap, type SpotMapHandle } from "@/components/map/spot-map";
import { Fr } from "@/components/ui/fr";
import { ChevronLeft, LocateIcon } from "@/components/ui/icons";
import { cn } from "@/lib/cn";
import { copy, textOf } from "@/lib/copy";
import type { Club, SpotSummary } from "@/lib/data/spots";
import { surfaceLabel } from "@/lib/format";
import { AMSTERDAM_CENTER, haversine, type LatLng } from "@/lib/geo";
import { positionOf, resumeIfGranted, startWatching, useLocation } from "@/lib/location";
import { DESCRIPTION_MAX, DUPLICATE_WARN_M, SPOT_NAME_MAX, SPOT_SURFACES } from "@/lib/validation";

type Props = { spots: SpotSummary[]; styleKey: MapStyleKey; then: "partie" | null };

/** Stable empties, so the map doesn't redraw its markers on every keystroke. */
const NO_CLUBS: Club[] = [];
const NO_PLAYED: string[] = [];
const noop = () => {};
/** Below this zoom the pin can sit a street away from the pitch. */
const MIN_ZOOM = 16;
const START = { center: AMSTERDAM_CENTER, zoom: 12 };

export function AddSpotForm({ spots, styleKey, then }: Props) {
  const router = useRouter();
  const mapRef = useRef<SpotMapHandle>(null);
  const location = useLocation();
  const position = positionOf(location);
  const [center, setCenter] = useState<LatLng>(START.center);
  const [zoom, setZoom] = useState(START.zoom);
  const [name, setName] = useState("");
  const [pitchCount, setPitchCount] = useState(1);
  const [surface, setSurface] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<{ message: string; slug?: string } | null>(null);
  const [saving, startSaving] = useTransition();
  const [mapReady, setMapReady] = useState(false);

  useEffect(() => {
    resumeIfGranted();
  }, []);

  // When we learn where the player is, take the map there once: they're often standing at the pitch.
  const flew = useRef(false);
  useEffect(() => {
    if (position && mapReady && !flew.current) {
      flew.current = true;
      mapRef.current?.flyTo(position, 17);
    }
  }, [position, mapReady]);

  const nearby = useMemo(() => {
    const closest = spots
      .map((s) => ({ s, d: haversine(center, s) }))
      .filter(({ d }) => d < DUPLICATE_WARN_M)
      .sort((a, b) => a.d - b.d)[0];
    return closest ?? null;
  }, [spots, center]);

  const zoomedIn = zoom >= MIN_ZOOM;
  const canSubmit = zoomedIn && name.trim().length >= 3 && !saving;

  const useMyLocation = () => {
    if (position) mapRef.current?.flyTo(position, 18);
    else {
      flew.current = false;
      startWatching();
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    startSaving(async () => {
      setError(null);
      const res = await addSpot({
        name,
        lat: center.lat,
        lng: center.lng,
        pitchCount,
        surface: (surface || null) as (typeof SPOT_SURFACES)[number] | null,
        description,
      });
      if (!res.ok) {
        setError({ message: res.error, slug: res.existing?.slug });
        return;
      }
      router.push(then === "partie" ? `/partie/nouvelle?spot=${res.slug}` : `/spots/${res.slug}`);
      router.refresh();
    });
  };

  return (
    <form
      onSubmit={submit}
      className="mx-auto flex max-w-xl flex-col px-4 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(7rem+env(safe-area-inset-bottom))] md:px-8 md:pt-8"
    >
      <header className="flex items-center gap-2">
        <button
          type="button"
          // A fixed destination rather than router.back(), which does nothing after a sign-in redirect or in a new tab.
          onClick={() => router.push(then === "partie" ? "/partie/nouvelle" : "/liste")}
          className="-ml-2 flex size-10 items-center justify-center rounded-full hover:bg-paper-2"
          aria-label={textOf(copy.log.back)}
        >
          <ChevronLeft className="size-6" />
        </button>
        <h1 className="text-2xl font-semibold">
          <Fr term={copy.addSpot.title} />
        </h1>
      </header>

      <p className="mt-3 text-sm text-ink-2">{copy.addSpot.intro}</p>
      <div className="relative mt-3 h-[44vh] min-h-72 overflow-hidden rounded-2xl border border-line bg-[#f3ede1]">
        <SpotMap
          ref={mapRef}
          spots={spots}
          clubs={NO_CLUBS}
          styleKey={styleKey}
          selectedSlug={null}
          playedSpotIds={NO_PLAYED}
          userPosition={position}
          onSelect={noop}
          bottomInset={0}
          initialView={START}
          onReady={() => setMapReady(true)}
          onMoveEnd={(c, z) => {
            setCenter(c);
            setZoom(z);
          }}
          className="absolute inset-0"
        />
        {/* The pin is drawn over the map, not as a marker: the map moves under it. */}
        <div className="pointer-events-none absolute top-1/2 left-1/2 z-10 -translate-x-1/2 -translate-y-full" aria-hidden>
          <svg viewBox="0 0 32 44" className="h-11 w-8 drop-shadow-md">
            <path d="M16 43C16 43 2 26.5 2 16a14 14 0 0 1 28 0c0 10.5-14 27-14 27Z" fill="var(--color-terra)" stroke="#fffdf8" strokeWidth="2" />
            <circle cx="16" cy="16" r="5" fill="#fffdf8" />
          </svg>
        </div>
        <span className="pointer-events-none absolute top-1/2 left-1/2 z-[9] size-2 -translate-1/2 rounded-full bg-ink/40" aria-hidden />
        <button
          type="button"
          onClick={useMyLocation}
          className={cn(
            "absolute right-3 bottom-3 z-10 flex h-10 items-center gap-2 rounded-full border border-line bg-card pr-4 pl-3 text-sm font-medium shadow-float hover:bg-paper",
            position && "text-terra",
          )}
        >
          <LocateIcon className={cn("size-5", location.status === "locating" && "animate-pulse")} />
          {location.status === "locating" ? copy.map.locating : copy.addSpot.useLocation}
        </button>
      </div>
      {location.status === "denied" && <p className="mt-2 text-xs text-ink-3">{copy.map.locationDenied}</p>}
      {!zoomedIn && <p className="mt-2 text-sm text-ink-3">Zoom in until you can see the pitch itself.</p>}
      {nearby && (
        <p className="mt-2 rounded-xl bg-gracht-soft px-3 py-2 text-sm text-gracht">
          {copy.addSpot.nearby(nearby.s.name, Math.max(10, Math.round(nearby.d / 10) * 10))}{" "}
          <Link href={`/spots/${nearby.s.slug}`} className="font-medium underline underline-offset-2">
            <Fr term={copy.spot.details} />
          </Link>
        </p>
      )}

      <label className="mt-6 block">
        <span className="text-sm font-medium">{copy.addSpot.name}</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
          minLength={3}
          maxLength={SPOT_NAME_MAX}
          placeholder={copy.addSpot.namePlaceholder}
          className="mt-1 h-12 w-full rounded-xl border border-line bg-card px-4 text-[16px] placeholder:text-ink-3 focus:border-ink/40 focus:outline-none"
        />
      </label>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div>
          <span className="text-sm font-medium" id="pitch-count-label">
            {copy.addSpot.pitchCount}
          </span>
          <div className="mt-1 flex h-12 items-center justify-between rounded-xl border border-line bg-card px-1.5" role="group" aria-labelledby="pitch-count-label">
            <button
              type="button"
              onClick={() => setPitchCount((n) => Math.max(1, n - 1))}
              className="flex size-9 items-center justify-center rounded-full text-xl hover:bg-paper-2"
              aria-label="One fewer"
            >
              −
            </button>
            <output className="numerals text-xl font-semibold" aria-live="polite">
              {pitchCount}
            </output>
            <button
              type="button"
              onClick={() => setPitchCount((n) => Math.min(20, n + 1))}
              className="flex size-9 items-center justify-center rounded-full text-xl hover:bg-paper-2"
              aria-label="One more"
            >
              +
            </button>
          </div>
        </div>
        <label className="block">
          <span className="text-sm font-medium">{copy.addSpot.surface}</span>
          <select
            value={surface}
            onChange={(e) => setSurface(e.target.value)}
            className="mt-1 h-12 w-full rounded-xl border border-line bg-card pl-4 text-[16px] text-ink"
          >
            <option value="">{copy.addSpot.surfaceUnknown}</option>
            {SPOT_SURFACES.map((s) => (
              <option key={s} value={s}>
                {surfaceLabel(s)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="mt-4 block">
        <span className="text-sm font-medium">{copy.addSpot.description}</span>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
          maxLength={DESCRIPTION_MAX}
          placeholder={copy.spot.descriptionPlaceholder}
          className="mt-1 block w-full resize-none rounded-xl border border-line bg-card px-4 py-3 text-[16px] placeholder:text-ink-3 focus:border-ink/40 focus:outline-none"
        />
      </label>

      {error && (
        <p className="mt-4 rounded-xl bg-terra-soft px-4 py-3 text-sm text-terra-dark" role="alert">
          {error.message}{" "}
          {error.slug && (
            <Link href={`/spots/${error.slug}`} className="font-medium underline underline-offset-2">
              <Fr term={copy.spot.details} />
            </Link>
          )}
        </p>
      )}

      <div className="safe-bottom fixed inset-x-0 bottom-16 z-20 border-t border-line bg-paper/95 px-4 py-3 backdrop-blur md:static md:mt-8 md:border-0 md:bg-transparent md:p-0">
        <div className="mx-auto max-w-xl">
          <button
            type="submit"
            disabled={!canSubmit}
            className="h-12 w-full rounded-full bg-terra font-semibold text-paper hover:bg-terra-dark disabled:opacity-40"
          >
            {saving ? copy.addSpot.saving : copy.addSpot.submit}
          </button>
        </div>
      </div>
    </form>
  );
}
