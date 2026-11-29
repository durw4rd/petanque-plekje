export type LatLng = { lat: number; lng: number };

/** Amsterdam, roughly: Dam square. Used as the map's starting point. */
export const AMSTERDAM_CENTER: LatLng = { lat: 52.3676, lng: 4.9041 };
export const AMSTERDAM_BOUNDS: [[number, number], [number, number]] = [
  [4.72, 52.27],
  [5.1, 52.44],
];

/** How far the map pans past the city, and where a new pitch may be placed: [[west, south], [east, north]]. */
export const MAP_MAX_BOUNDS: [[number, number], [number, number]] = [
  [AMSTERDAM_BOUNDS[0][0] - 0.15, AMSTERDAM_BOUNDS[0][1] - 0.08],
  [AMSTERDAM_BOUNDS[1][0] + 0.15, AMSTERDAM_BOUNDS[1][1] + 0.08],
];

export const insideMapBounds = ({ lat, lng }: LatLng) =>
  lng >= MAP_MAX_BOUNDS[0][0] && lng <= MAP_MAX_BOUNDS[1][0] && lat >= MAP_MAX_BOUNDS[0][1] && lat <= MAP_MAX_BOUNDS[1][1];

const EARTH_RADIUS_M = 6_371_008.8;
const rad = (deg: number) => (deg * Math.PI) / 180;

/** Great-circle distance in metres. */
export function haversine(a: LatLng, b: LatLng): number {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** "350 m", "1,2 km", "12 km": Dutch-style decimal comma, rounded for humans. */
export function formatDistance(metres: number): string {
  if (metres < 1000) return `${Math.max(10, Math.round(metres / 10) * 10)} m`;
  if (metres < 10_000) return `${(metres / 1000).toFixed(1).replace(".", ",")} km`;
  return `${Math.round(metres / 1000)} km`;
}

/** Rough cycling time in minutes at 15 km/h, the Amsterdam default. */
export function bikeMinutes(metres: number): number {
  return Math.max(1, Math.round(metres / 250));
}

/** Cycling directions in the user's maps app (Google Maps' universal URL opens the app where installed). */
export function directionsUrl(to: LatLng): string {
  const params = new URLSearchParams({ api: "1", destination: `${to.lat},${to.lng}`, travelmode: "bicycling" });
  return `https://www.google.com/maps/dir/?${params}`;
}
