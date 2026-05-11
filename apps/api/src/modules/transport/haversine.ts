/** Great-circle distance in metres between two WGS-84 points. */
const EARTH_RADIUS_M = 6_371_000;

export function haversineMetres(
  lat1: number, lon1: number,
  lat2: number, lon2: number,
): number {
  const p1 = (lat1 * Math.PI) / 180;
  const p2 = (lat2 * Math.PI) / 180;
  const dp = ((lat2 - lat1) * Math.PI) / 180;
  const dl = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dp / 2) ** 2 +
    Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(a));
}

/** Pick the nearest stop from a list. Returns null when the list is empty. */
export function nearestStop<T extends { latitude: number; longitude: number }>(
  lat: number, lon: number, stops: T[],
): { stop: T; distanceM: number } | null {
  if (!stops.length) return null;
  let best = stops[0]!;
  let bestDist = haversineMetres(lat, lon, best.latitude, best.longitude);
  for (let i = 1; i < stops.length; i++) {
    const s = stops[i]!;
    const d = haversineMetres(lat, lon, s.latitude, s.longitude);
    if (d < bestDist) { best = s; bestDist = d; }
  }
  return { stop: best, distanceM: bestDist };
}
