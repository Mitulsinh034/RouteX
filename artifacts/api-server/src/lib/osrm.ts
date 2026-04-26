import { logger } from "./logger";

type LatLng = [number, number];

interface CacheEntry {
  expires: number;
  waypoints: LatLng[];
  distanceMeters: number;
  durationSeconds: number;
}

const cache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 60 * 60 * 1000;
const OSRM_BASE = process.env["OSRM_BASE_URL"] ?? "https://router.project-osrm.org";
const OSRM_TIMEOUT_MS = 8_000;

const inflight = new Map<string, Promise<RoadRoute>>();

export interface RoadRoute {
  waypoints: LatLng[];
  distanceMeters: number;
  durationSeconds: number;
  fallback: boolean;
}

interface OSRMOptions {
  via?: { lat: number; lng: number };
  excludeMotorway?: boolean;
}

function key(
  oLat: number,
  oLng: number,
  dLat: number,
  dLng: number,
  opts: OSRMOptions,
): string {
  const v = opts.via ? `${opts.via.lat.toFixed(3)},${opts.via.lng.toFixed(3)}` : "-";
  const e = opts.excludeMotorway ? "x" : "-";
  return `${oLat.toFixed(4)},${oLng.toFixed(4)}|${dLat.toFixed(4)},${dLng.toFixed(4)}|${v}|${e}`;
}

function simplifyPolyline(points: LatLng[], maxPoints: number): LatLng[] {
  if (points.length <= maxPoints) return points;
  const stride = (points.length - 1) / (maxPoints - 1);
  const out: LatLng[] = [];
  for (let i = 0; i < maxPoints - 1; i++) {
    const idx = Math.round(i * stride);
    out.push(points[idx]!);
  }
  out.push(points[points.length - 1]!);
  return out;
}

function straightLineFallback(
  oLat: number,
  oLng: number,
  dLat: number,
  dLng: number,
): RoadRoute {
  const dx = dLng - oLng;
  const dy = dLat - oLat;
  const km = Math.sqrt(dx * dx + dy * dy) * 111;
  const steps = 32;
  const waypoints: LatLng[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    waypoints.push([oLat + dy * t, oLng + dx * t]);
  }
  return {
    waypoints,
    distanceMeters: km * 1000,
    durationSeconds: (km / 50) * 3600,
    fallback: true,
  };
}

async function fetchOSRM(
  oLat: number,
  oLng: number,
  dLat: number,
  dLng: number,
  opts: OSRMOptions,
): Promise<RoadRoute> {
  const points: string[] = [`${oLng},${oLat}`];
  if (opts.via) points.push(`${opts.via.lng},${opts.via.lat}`);
  points.push(`${dLng},${dLat}`);
  const exclude = opts.excludeMotorway ? "&exclude=motorway" : "";
  const url = `${OSRM_BASE}/route/v1/driving/${points.join(";")}?overview=full&geometries=geojson&steps=false${exclude}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), OSRM_TIMEOUT_MS);
  try {
    const resp = await fetch(url, { signal: controller.signal });
    if (!resp.ok) throw new Error(`OSRM HTTP ${resp.status}`);
    const data = (await resp.json()) as {
      code?: string;
      routes?: Array<{
        geometry?: { coordinates?: number[][] };
        distance?: number;
        duration?: number;
      }>;
    };
    if (data.code !== "Ok" || !data.routes?.length) {
      throw new Error(`OSRM bad response: ${data.code}`);
    }
    const route = data.routes[0]!;
    const coords = route.geometry?.coordinates ?? [];
    if (coords.length < 2) throw new Error("OSRM empty geometry");
    const raw: LatLng[] = coords.map((c) => [c[1] as number, c[0] as number]);
    const waypoints = simplifyPolyline(raw, 400);
    return {
      waypoints,
      distanceMeters: route.distance ?? 0,
      durationSeconds: route.duration ?? 0,
      fallback: false,
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function getRoadRoute(
  originLat: number,
  originLng: number,
  destLat: number,
  destLng: number,
  opts: OSRMOptions = {},
): Promise<RoadRoute> {
  const k = key(originLat, originLng, destLat, destLng, opts);
  const hit = cache.get(k);
  const now = Date.now();
  if (hit && hit.expires > now) {
    return {
      waypoints: hit.waypoints,
      distanceMeters: hit.distanceMeters,
      durationSeconds: hit.durationSeconds,
      fallback: false,
    };
  }
  const existing = inflight.get(k);
  if (existing) return existing;

  const promise = (async () => {
    try {
      const r = await fetchOSRM(originLat, originLng, destLat, destLng, opts);
      cache.set(k, {
        expires: now + CACHE_TTL_MS,
        waypoints: r.waypoints,
        distanceMeters: r.distanceMeters,
        durationSeconds: r.durationSeconds,
      });
      return r;
    } catch (err) {
      logger.warn({ err, lane: k }, "OSRM lookup failed, using straight-line fallback");
      return straightLineFallback(originLat, originLng, destLat, destLng);
    } finally {
      inflight.delete(k);
    }
  })();
  inflight.set(k, promise);
  return promise;
}

export async function getRoadWaypoints(
  originLat: number,
  originLng: number,
  destLat: number,
  destLng: number,
  opts: OSRMOptions = {},
): Promise<LatLng[]> {
  const r = await getRoadRoute(originLat, originLng, destLat, destLng, opts);
  return r.waypoints;
}
