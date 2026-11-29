"use client";

import { useSyncExternalStore } from "react";
import type { LatLng } from "./geo";

/**
 * One shared watch on the user's position for the map, the list and the log flow.
 * Permission is asked only after a tap; once granted, later visits start watching on their own.
 */
export type LocationState =
  | { status: "idle" }
  | { status: "locating" }
  | { status: "ok"; position: LatLng; accuracy: number; at: number }
  | { status: "denied" }
  | { status: "unavailable" };

const STORAGE_KEY = "plekje:last-position";

let state: LocationState = { status: "idle" };
let watchId: number | null = null;
const listeners = new Set<() => void>();

function set(next: LocationState) {
  state = next;
  if (next.status === "ok") {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {}
  }
  listeners.forEach((l) => l());
}

function restore() {
  if (typeof window === "undefined" || state.status !== "idle") return;
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (raw) state = JSON.parse(raw) as LocationState;
  } catch {}
}

export function startWatching() {
  if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
    set({ status: "unavailable" });
    return;
  }
  if (watchId != null) return;
  if (state.status !== "ok") set({ status: "locating" });
  watchId = navigator.geolocation.watchPosition(
    (pos) =>
      set({
        status: "ok",
        position: { lat: pos.coords.latitude, lng: pos.coords.longitude },
        accuracy: pos.coords.accuracy,
        at: pos.timestamp,
      }),
    (err) => {
      if (watchId != null) navigator.geolocation.clearWatch(watchId);
      watchId = null;
      set(err.code === err.PERMISSION_DENIED ? { status: "denied" } : { status: "unavailable" });
    },
    { enableHighAccuracy: true, maximumAge: 30_000, timeout: 20_000 },
  );
}

/** Starts watching silently if the user already granted permission on an earlier visit. */
export async function resumeIfGranted() {
  try {
    const perm = await navigator.permissions?.query({ name: "geolocation" as PermissionName });
    if (perm?.state === "granted") startWatching();
  } catch {}
}

function subscribe(listener: () => void) {
  restore();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const IDLE: LocationState = { status: "idle" };
const getSnapshot = () => state;
const getServerSnapshot = () => IDLE;

export function useLocation(): LocationState {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function positionOf(s: LocationState): LatLng | null {
  return s.status === "ok" ? s.position : null;
}
