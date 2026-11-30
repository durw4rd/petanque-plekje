"use client";

import type { Map as MapLibreMap, Marker } from "maplibre-gl";
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import type { Club, SpotSummary } from "@/lib/data/spots";
import { AMSTERDAM_BOUNDS, AMSTERDAM_CENTER, MAP_MAX_BOUNDS, type LatLng } from "@/lib/geo";
import { mapStyle, type MapStyleKey } from "./map-style";

export type SpotMapHandle = {
  flyTo: (p: LatLng, zoom?: number) => void;
};

type Props = {
  spots: SpotSummary[];
  clubs: Club[];
  styleKey: MapStyleKey;
  selectedSlug: string | null;
  playedSpotIds: string[];
  userPosition: LatLng | null;
  onSelect: (slug: string | null) => void;
  /** Space the bottom sheet covers, so centred spots stay visible above it. */
  bottomInset: number;
  ref?: Ref<SpotMapHandle>;
  interactive?: boolean;
  className?: string;
  /** Where to open instead of framing all the pitches (the add-a-pitch picker). */
  initialView?: { center: LatLng; zoom: number };
  /** Called with the map's centre and zoom whenever it stops moving. */
  onMoveEnd?: (center: LatLng, zoom: number) => void;
  /** Called once the map has loaded and can fly. */
  onReady?: () => void;
};

/** A small boule with crossing grooves, the same drawing as the logo. */
const BOULE_SVG = `<svg viewBox="0 0 40 40" aria-hidden="true"><defs><radialGradient id="pkb" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#eef1f4"/><stop offset=".55" stop-color="#aab2bb"/><stop offset="1" stop-color="#6f7a86"/></radialGradient><clipPath id="pkc"><circle cx="20" cy="20" r="20"/></clipPath></defs><circle cx="20" cy="20" r="20" fill="url(#pkb)"/><g clip-path="url(#pkc)" fill="none" stroke="#1F2A44" stroke-opacity=".55" stroke-width="2.4" stroke-linecap="round"><path d="M6 6 Q16 24 34 34"/><path d="M34 6 Q24 24 6 34"/></g></svg>`;

/** Clubs get a small "Club" pill: a flag icon at this size reads as a parking sign. */
const CLUB_LABEL = `<span aria-hidden="true">Club</span>`;

/** Frames the city itself; Weesp and Driemond are a pan away rather than shrinking everything. */
function spotBounds(all: SpotSummary[]): [[number, number], [number, number]] {
  const spots = all.filter((s) => s.stadsdeel !== "Weesp");
  if (!spots.length) return AMSTERDAM_BOUNDS;
  const lngs = spots.map((s) => s.lng);
  const lats = spots.map((s) => s.lat);
  return [
    [Math.min(...lngs), Math.min(...lats)],
    [Math.max(...lngs), Math.max(...lats)],
  ];
}

export function SpotMap({
  spots,
  clubs,
  styleKey,
  selectedSlug,
  playedSpotIds,
  userPosition,
  onSelect,
  bottomInset,
  ref,
  interactive = true,
  className,
  initialView,
  onMoveEnd,
  onReady,
}: Props) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markers = useRef(new Map<string, { marker: Marker; el: HTMLButtonElement; spot: SpotSummary }>());
  const youMarker = useRef<Marker | null>(null);
  const libRef = useRef<typeof import("maplibre-gl") | null>(null);
  const onSelectRef = useRef(onSelect);
  const onMoveEndRef = useRef(onMoveEnd);
  const onReadyRef = useRef(onReady);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    onSelectRef.current = onSelect;
    onMoveEndRef.current = onMoveEnd;
    onReadyRef.current = onReady;
  }, [onSelect, onMoveEnd, onReady]);

  // Create the map once.
  useEffect(() => {
    let cancelled = false;
    let map: MapLibreMap | null = null;
    import("maplibre-gl").then((lib) => {
      if (cancelled || !container.current) return;
      libRef.current = lib;
      const maplibregl = lib;
      // Served from /public (see scripts/vendor-assets.mjs) so bundling can't break the worker path.
      maplibregl.setWorkerUrl("/vendor/maplibre-gl-worker.mjs");
      const m = new maplibregl.Map({
        container: container.current,
        style: mapStyle(styleKey),
        center: [AMSTERDAM_CENTER.lng, AMSTERDAM_CENTER.lat],
        zoom: 11.5,
        minZoom: 10,
        maxZoom: 19,
        maxBounds: MAP_MAX_BOUNDS,
        attributionControl: { compact: true },
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        interactive,
        cooperativeGestures: false,
      });
      map = m;
      m.touchZoomRotate.disableRotation();
      m.keyboard.disableRotation();
      // Phones open on the city centre (a few outer pitches are a swipe away); wider screens frame them all.
      if (initialView) {
        m.jumpTo({ center: [initialView.center.lng, initialView.center.lat], zoom: initialView.zoom });
      } else if (container.current.clientWidth < 600) {
        m.jumpTo({ center: [4.893, 52.362], zoom: 11.7 });
      } else {
        m.fitBounds(spotBounds(spots), { padding: 60, animate: false });
      }
      // Markers shrink to dots when zoomed out so the city doesn't disappear under them.
      const setDensity = () => {
        container.current?.setAttribute("data-zoom", m.getZoom() < 12.6 ? "far" : m.getZoom() < 14 ? "mid" : "near");
      };
      setDensity();
      m.on("zoom", setDensity);
      m.on("moveend", () => {
        const c = m.getCenter();
        onMoveEndRef.current?.({ lat: c.lat, lng: c.lng }, m.getZoom());
      });
      m.on("click", (ev) => {
        // A click on empty map closes the sheet; markers stop propagation.
        if ((ev.originalEvent.target as HTMLElement).closest(".pk-marker")) return;
        onSelectRef.current(null);
      });
      mapRef.current = m;
      m.once("load", () => {
        if (cancelled) return;
        // Start with the compact attribution folded into its (i) button; credits are also on /a-propos.
        container.current?.querySelector(".maplibregl-compact-show")?.classList.remove("maplibregl-compact-show");
        setReady(true);
        onReadyRef.current?.();
      });
    });
    const registry = markers.current;
    return () => {
      cancelled = true;
      registry.clear();
      map?.remove();
      mapRef.current = null;
      youMarker.current = null;
      // Next keeps a page we navigate away from in a hidden <Activity>: effects clean up but state
      // survives. Without this, `ready` stays true, the rebuilt map never flips it, and the marker
      // effects never run again: an empty map after going to another tab and back.
      setReady(false);
    };
    // The style and spots are fixed for the lifetime of the page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Spot markers.
  useEffect(() => {
    const map = mapRef.current;
    const lib = libRef.current;
    if (!ready || !map || !lib) return;
    const maplibregl = lib;
    const registry = markers.current;
    const created: Marker[] = [];
    for (const spot of spots) {
      const el = document.createElement("button");
      el.type = "button";
      el.className = "pk-marker";
      el.dataset.kind = spot.kind;
      el.setAttribute("aria-label", `${spot.name}${spot.buurt ? `, ${spot.buurt}` : ""}`);
      el.innerHTML = `<span class="pk-boule">${BOULE_SVG}</span>${spot.pitchCount > 1 ? `<span class="pk-count">${spot.pitchCount}</span>` : ""}`;
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        onSelectRef.current(spot.slug);
      });
      const marker = new maplibregl.Marker({ element: el, anchor: "center" }).setLngLat([spot.lng, spot.lat]).addTo(map);
      registry.set(spot.slug, { marker, el, spot });
      created.push(marker);
    }
    for (const club of clubs) {
      const el = document.createElement("div");
      el.className = "pk-club";
      el.title = club.name;
      el.setAttribute("role", "img");
      el.setAttribute("aria-label", `Club: ${club.name}`);
      el.innerHTML = CLUB_LABEL;
      created.push(new maplibregl.Marker({ element: el, anchor: "center" }).setLngLat([club.lng, club.lat]).addTo(map));
    }
    return () => {
      created.forEach((m) => m.remove());
      registry.clear();
    };
  }, [ready, spots, clubs]);

  // Selected and played states.
  useEffect(() => {
    const played = new Set(playedSpotIds);
    for (const [slug, { el, spot }] of markers.current) {
      el.setAttribute("data-selected", String(slug === selectedSlug));
      el.setAttribute("data-played", String(played.has(spot.id)));
      el.style.setProperty("z-index", slug === selectedSlug ? "2" : "");
    }
    const selected = selectedSlug ? markers.current.get(selectedSlug) : null;
    const map = mapRef.current;
    if (selected && map) {
      map.easeTo({
        center: [selected.spot.lng, selected.spot.lat],
        zoom: Math.max(map.getZoom(), 14),
        padding: { top: 80, bottom: bottomInset, left: 0, right: 0 },
        duration: 600,
      });
    }
  }, [selectedSlug, playedSpotIds, ready, bottomInset]);

  // The "you are here" cochonnet.
  useEffect(() => {
    const map = mapRef.current;
    const lib = libRef.current;
    if (!ready || !map || !lib) return;
    if (!userPosition) {
      youMarker.current?.remove();
      youMarker.current = null;
      return;
    }
    const maplibregl = lib;
    if (!youMarker.current) {
      const el = document.createElement("div");
      el.className = "pk-you";
      el.setAttribute("role", "img");
      el.setAttribute("aria-label", "You are here");
      youMarker.current = new maplibregl.Marker({ element: el }).setLngLat([userPosition.lng, userPosition.lat]).addTo(map);
    } else {
      youMarker.current.setLngLat([userPosition.lng, userPosition.lat]);
    }
  }, [userPosition, ready]);

  useImperativeHandle(ref, () => ({
    flyTo: (p, zoom = 14.5) => mapRef.current?.flyTo({ center: [p.lng, p.lat], zoom, duration: 900 }),
  }));

  // MapLibre's stylesheet sets `position: relative` on the map element (unlayered, so it beats
  // Tailwind utilities); the outer element carries the layout and the map fills it.
  return (
    <div className={className}>
      <div ref={container} className="h-full w-full" aria-label="Map of pétanque pitches" role="region" />
    </div>
  );
}
