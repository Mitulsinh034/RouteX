import { db, shipmentsTable, alertsTable, type ShipmentRow } from "@workspace/db";
import { eq } from "drizzle-orm";
import { haversineKm } from "./geo";
import { scoreShipmentRisk } from "./aiScore";
import { logger } from "./logger";
import { getRoadRoute } from "./osrm";

export interface LiveTruck {
  id: string;
  trackingCode: string;
  lat: number;
  lng: number;
  heading: number;
  speedKph: number;
  riskScore: number;
  status: string;
  progress: number;
  waypointIndex: number;
  totalWaypoints: number;
  disruption: ActiveDisruption | null;
}

export interface ActiveDisruption {
  type: "traffic" | "weather" | "closure" | "rest";
  label: string;
  until: number;
}

interface TruckState extends LiveTruck {
  segmentProgress: number;
  baseSpeed: number;
  speedFactor: number;
}

interface SimState {
  running: boolean;
  startedAt: Date | null;
  disruptionsInjected: number;
  truckCount: number;
  intervalId: NodeJS.Timeout | null;
  disruptionTimer: NodeJS.Timeout | null;
  trucks: Map<string, TruckState>;
}

const state: SimState = {
  running: false,
  startedAt: null,
  disruptionsInjected: 0,
  truckCount: 0,
  intervalId: null,
  disruptionTimer: null,
  trucks: new Map(),
};

const TICK_MS = 3000;

function pickInitialIndex(wps: number[][], lat: number, lng: number): number {
  if (wps.length < 2) return 0;
  let bestIdx = 0;
  let bestDist = Number.POSITIVE_INFINITY;
  for (let i = 0; i < wps.length - 1; i++) {
    const p = wps[i]!;
    const d = (p[0]! - lat) ** 2 + (p[1]! - lng) ** 2;
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  return bestIdx;
}

function shipmentToTruck(s: ShipmentRow): TruckState {
  const wps = ((s.waypoints ?? []) as number[][]).filter((p) => Array.isArray(p) && p.length >= 2);
  const idx = pickInitialIndex(wps, s.currentLat, s.currentLng);
  return {
    id: s.id,
    trackingCode: s.trackingCode,
    lat: s.currentLat,
    lng: s.currentLng,
    heading: 0,
    speedKph: 50 + Math.random() * 20,
    riskScore: s.riskScore,
    status: s.status,
    progress: s.progress,
    waypointIndex: idx,
    totalWaypoints: wps.length,
    disruption: null,
    segmentProgress: 0,
    baseSpeed: 55 + Math.random() * 15,
    speedFactor: 1,
  };
}

async function ensureWaypoints(s: ShipmentRow): Promise<number[][]> {
  const wps = (s.waypoints ?? []) as number[][];
  if (wps.length >= 2) return wps;
  try {
    const r = await getRoadRoute(s.originLat, s.originLng, s.destLat, s.destLng);
    await db
      .update(shipmentsTable)
      .set({ waypoints: r.waypoints as number[][] })
      .where(eq(shipmentsTable.id, s.id));
    logger.info({ id: s.id, code: s.trackingCode, n: r.waypoints.length }, "backfilled road waypoints");
    return r.waypoints as number[][];
  } catch (err) {
    logger.warn({ err, id: s.id }, "could not backfill waypoints");
    return [
      [s.originLat, s.originLng],
      [s.destLat, s.destLng],
    ];
  }
}

async function loadTrucks(): Promise<void> {
  const shipments = await db
    .select()
    .from(shipmentsTable)
    .where(eq(shipmentsTable.status, "in_transit"));

  state.trucks.clear();
  for (const s of shipments) {
    const wps = await ensureWaypoints(s);
    const truck = shipmentToTruck({ ...s, waypoints: wps });
    state.trucks.set(s.id, truck);
  }
  state.truckCount = state.trucks.size;
}

function isPeakHourIST(now: Date): boolean {
  const istMinutes = (now.getUTCHours() * 60 + now.getUTCMinutes() + 330) % (24 * 60);
  const h = Math.floor(istMinutes / 60);
  return h === 8 || h === 9 || h === 17 || h === 18 || h === 19;
}

function gauss(mean: number, stdev: number): number {
  const u = 1 - Math.random();
  const v = Math.random();
  return mean + stdev * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function bearingDeg(a: [number, number], b: [number, number]): number {
  const dy = b[0] - a[0];
  const dx = b[1] - a[1];
  return ((Math.atan2(dx, dy) * 180) / Math.PI + 360) % 360;
}

async function tick(): Promise<void> {
  const now = Date.now();
  for (const [id, truck] of state.trucks) {
    const [s] = await db.select().from(shipmentsTable).where(eq(shipmentsTable.id, id));
    if (!s) {
      state.trucks.delete(id);
      continue;
    }
    if (s.status !== "in_transit") continue;

    const wps = (s.waypoints ?? []) as number[][];
    if (wps.length < 2) continue;

    if (truck.disruption && truck.disruption.until <= now) {
      truck.disruption = null;
      truck.speedFactor = 1;
    }

    const peak = isPeakHourIST(new Date());
    const peakFactor = peak ? 0.6 : 1;
    truck.baseSpeed = Math.max(15, Math.min(90, truck.baseSpeed + gauss(0, 2)));
    const effectiveSpeed = Math.max(0, truck.baseSpeed * peakFactor * truck.speedFactor);
    const distPerTick = effectiveSpeed * (TICK_MS / 1000 / 3600);

    let idx = Math.min(truck.waypointIndex, wps.length - 2);
    let segProgress = truck.segmentProgress;
    let remaining = distPerTick;

    while (remaining > 0 && idx < wps.length - 1) {
      const p1 = wps[idx]!;
      const p2 = wps[idx + 1]!;
      const segKm = Math.max(0.001, haversineKm({ lat: p1[0]!, lng: p1[1]! }, { lat: p2[0]!, lng: p2[1]! }));
      const segRemainKm = (1 - segProgress) * segKm;
      if (remaining < segRemainKm) {
        segProgress += remaining / segKm;
        remaining = 0;
      } else {
        remaining -= segRemainKm;
        idx += 1;
        segProgress = 0;
      }
    }

    let lat: number;
    let lng: number;
    let heading = truck.heading;
    let delivered = false;

    if (idx >= wps.length - 1) {
      const last = wps[wps.length - 1]!;
      lat = last[0]!;
      lng = last[1]!;
      idx = wps.length - 1;
      segProgress = 1;
      delivered = true;
    } else {
      const p1 = wps[idx]!;
      const p2 = wps[idx + 1]!;
      lat = p1[0]! + (p2[0]! - p1[0]!) * segProgress;
      lng = p1[1]! + (p2[1]! - p1[1]!) * segProgress;
      heading = bearingDeg([p1[0]!, p1[1]!], [p2[0]!, p2[1]!]);
    }

    const overall = Math.min(1, (idx + segProgress) / Math.max(1, wps.length - 1));

    const updates: Partial<ShipmentRow> = {
      currentLat: lat,
      currentLng: lng,
      progress: overall,
    };
    if (delivered) updates.status = "delivered";
    await db.update(shipmentsTable).set(updates).where(eq(shipmentsTable.id, id));

    truck.lat = lat;
    truck.lng = lng;
    truck.heading = heading;
    truck.waypointIndex = idx;
    truck.totalWaypoints = wps.length;
    truck.segmentProgress = segProgress;
    truck.progress = overall;
    truck.speedKph = effectiveSpeed;
    truck.status = updates.status ?? truck.status;
  }
}

const DISRUPTION_KINDS: Array<{
  type: ActiveDisruption["type"];
  label: string;
  alertType: string;
  severity: string;
  message: string;
  speedFactor: number;
  durationMsRange: [number, number];
  skipWaypoints?: number;
}> = [
  {
    type: "traffic",
    label: "Heavy traffic",
    alertType: "TRAFFIC_JAM",
    severity: "high",
    message: "Heavy congestion detected on active route",
    speedFactor: 0.16,
    durationMsRange: [3 * 60_000, 8 * 60_000],
  },
  {
    type: "weather",
    label: "Heavy rain",
    alertType: "WEATHER",
    severity: "high",
    message: "Severe weather alert — heavy rain on route",
    speedFactor: 0.55,
    durationMsRange: [10 * 60_000, 20 * 60_000],
  },
  {
    type: "closure",
    label: "Rerouting",
    alertType: "ROAD_CLOSURE",
    severity: "critical",
    message: "Road closure reported — automatic detour applied",
    speedFactor: 0.7,
    durationMsRange: [4 * 60_000, 10 * 60_000],
    skipWaypoints: 3,
  },
  {
    type: "rest",
    label: "Mandatory rest",
    alertType: "REST_STOP",
    severity: "low",
    message: "Driver rest stop in progress",
    speedFactor: 0,
    durationMsRange: [2 * 60_000, 5 * 60_000],
  },
];

async function injectDisruption(): Promise<void> {
  const trucks = Array.from(state.trucks.values()).filter(
    (t) => t.status === "in_transit" && !t.disruption,
  );
  if (trucks.length === 0) {
    scheduleNextDisruption();
    return;
  }
  const target = trucks[Math.floor(Math.random() * trucks.length)]!;
  const kind = DISRUPTION_KINDS[Math.floor(Math.random() * DISRUPTION_KINDS.length)]!;
  const [s] = await db.select().from(shipmentsTable).where(eq(shipmentsTable.id, target.id));
  if (!s) {
    scheduleNextDisruption();
    return;
  }

  const dur = kind.durationMsRange[0] + Math.random() * (kind.durationMsRange[1] - kind.durationMsRange[0]);
  target.disruption = { type: kind.type, label: kind.label, until: Date.now() + dur };
  target.speedFactor = kind.speedFactor;

  if (kind.skipWaypoints) {
    const wps = (s.waypoints ?? []) as number[][];
    const newIdx = Math.min(wps.length - 1, target.waypointIndex + kind.skipWaypoints);
    target.waypointIndex = newIdx;
    target.segmentProgress = 0;
  }

  const risk = scoreShipmentRisk(s, {
    trafficLevel: kind.type === "traffic" ? 0.95 : undefined,
    rainIntensity: kind.type === "weather" ? 0.85 : undefined,
    roadClosureProbability: kind.type === "closure" ? 0.9 : undefined,
  });

  await db.update(shipmentsTable).set({ riskScore: risk.delayProbability }).where(eq(shipmentsTable.id, s.id));
  target.riskScore = risk.delayProbability;

  if (kind.severity !== "low") {
    await db.insert(alertsTable).values({
      shipmentId: s.id,
      trackingCode: s.trackingCode,
      type: kind.alertType,
      severity: kind.severity,
      message: `${kind.message} on shipment ${s.trackingCode}`,
      status: "open",
    });
    state.disruptionsInjected += 1;
  }

  scheduleNextDisruption();
}

function scheduleNextDisruption(): void {
  if (state.disruptionTimer) clearTimeout(state.disruptionTimer);
  if (!state.running) return;
  const delay = 90_000 + Math.random() * 60_000;
  state.disruptionTimer = setTimeout(() => {
    void injectDisruption();
  }, delay);
}

export async function startSimulator(): Promise<void> {
  if (state.running) return;
  await loadTrucks();
  state.running = true;
  state.startedAt = new Date();
  state.disruptionsInjected = 0;
  state.intervalId = setInterval(() => {
    void tick().catch((err) => logger.error({ err }, "simulator tick failed"));
  }, TICK_MS);
  scheduleNextDisruption();
  logger.info({ trucks: state.truckCount }, "simulator started");
}

export function stopSimulator(): void {
  if (!state.running) return;
  state.running = false;
  if (state.intervalId) clearInterval(state.intervalId);
  if (state.disruptionTimer) clearTimeout(state.disruptionTimer);
  state.intervalId = null;
  state.disruptionTimer = null;
  logger.info("simulator stopped");
}

export function getStatus(): {
  running: boolean;
  truckCount: number;
  startedAt: string | null;
  disruptionsInjected: number;
} {
  return {
    running: state.running,
    truckCount: state.truckCount,
    startedAt: state.startedAt ? state.startedAt.toISOString() : null,
    disruptionsInjected: state.disruptionsInjected,
  };
}

export function getLiveTrucks(): LiveTruck[] {
  return Array.from(state.trucks.values()).map((t) => ({
    id: t.id,
    trackingCode: t.trackingCode,
    lat: t.lat,
    lng: t.lng,
    heading: t.heading,
    speedKph: t.speedKph,
    riskScore: t.riskScore,
    status: t.status,
    progress: t.progress,
    waypointIndex: t.waypointIndex,
    totalWaypoints: t.totalWaypoints,
    disruption: t.disruption,
  }));
}

export async function reloadTrucks(): Promise<void> {
  await loadTrucks();
}
