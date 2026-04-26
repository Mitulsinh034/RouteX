export type LatLng = [number, number];

export function toLatLngArray(wps: number[][] | null | undefined): LatLng[] {
  if (!wps) return [];
  return wps
    .filter((p) => Array.isArray(p) && p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]))
    .map((p) => [p[0]!, p[1]!] as LatLng);
}

export function splitPolylineAtProgress(
  wps: number[][] | null | undefined,
  progress: number,
): { completed: LatLng[]; remaining: LatLng[] } {
  const pts = toLatLngArray(wps);
  if (pts.length < 2) {
    return { completed: pts, remaining: pts };
  }
  const n = pts.length - 1;
  const t = Math.max(0, Math.min(1, progress)) * n;
  const i = Math.min(n - 1, Math.floor(t));
  const f = t - i;
  const p1 = pts[i]!;
  const p2 = pts[i + 1]!;
  const split: LatLng = [p1[0] + (p2[0] - p1[0]) * f, p1[1] + (p2[1] - p1[1]) * f];
  return {
    completed: [...pts.slice(0, i + 1), split],
    remaining: [split, ...pts.slice(i + 1)],
  };
}

export function splitPolylineAtPoint(
  wps: number[][] | null | undefined,
  lat: number,
  lng: number,
): { completed: LatLng[]; remaining: LatLng[] } {
  const pts = toLatLngArray(wps);
  if (pts.length < 2) return { completed: pts, remaining: pts };
  let bestIdx = 0;
  let bestDist = Number.POSITIVE_INFINITY;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]!;
    const d = (p[0] - lat) ** 2 + (p[1] - lng) ** 2;
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  const split: LatLng = [lat, lng];
  return {
    completed: [...pts.slice(0, bestIdx + 1), split],
    remaining: [split, ...pts.slice(bestIdx + 1)],
  };
}
