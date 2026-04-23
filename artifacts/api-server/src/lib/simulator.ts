import { db, shipmentsTable, alertsTable, type ShipmentRow } from "@workspace/db";
import { eq } from "drizzle-orm";
import { interpolate, haversineKm } from "./geo";
import { scoreShipmentRisk } from "./aiScore";
import { logger } from "./logger";

export interface LiveTruck {
  id: string;
  trackingCode: string;
  lat: number;
  lng: number;
  speedKph: number;
  riskScore: number;
  status: string;
  progress: number;
}

interface SimState {
  running: boolean;
  startedAt: Date | null;
  disruptionsInjected: number;
  truckCount: number;
  intervalId: NodeJS.Timeout | null;
  disruptionTimer: NodeJS.Timeout | null;
  trucks: Map<string, LiveTruck>;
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

const DISRUPTIONS = [
  { type: "TRAFFIC_JAM", severity: "medium", message: "Heavy congestion detected on active route" },
  { type: "WEATHER", severity: "high", message: "Severe weather alert — heavy rain on route" },
  { type: "ROAD_CLOSURE", severity: "critical", message: "Road closure reported — rerouting required" },
  { type: "BREAKDOWN", severity: "high", message: "Vehicle breakdown — backup truck dispatched" },
];

async function loadTrucks(): Promise<void> {
  const shipments = await db
    .select()
    .from(shipmentsTable)
    .where(eq(shipmentsTable.status, "in_transit"));

  state.trucks.clear();
  for (const s of shipments) {
    state.trucks.set(s.id, shipmentToTruck(s));
  }
  state.truckCount = state.trucks.size;
}

function shipmentToTruck(s: ShipmentRow): LiveTruck {
  return {
    id: s.id,
    trackingCode: s.trackingCode,
    lat: s.currentLat,
    lng: s.currentLng,
    speedKph: 50 + Math.random() * 25,
    riskScore: s.riskScore,
    status: s.status,
    progress: s.progress,
  };
}

async function tick(): Promise<void> {
  for (const [id, truck] of state.trucks) {
    const [s] = await db.select().from(shipmentsTable).where(eq(shipmentsTable.id, id));
    if (!s) {
      state.trucks.delete(id);
      continue;
    }
    if (s.status !== "in_transit") {
      continue;
    }

    const totalDistance = haversineKm(
      { lat: s.originLat, lng: s.originLng },
      { lat: s.destLat, lng: s.destLng },
    );
    const stepKm = (truck.speedKph / 60) * (3 / 60); // 3 second tick
    const newProgress = Math.min(1, s.progress + stepKm / Math.max(totalDistance, 1));
    const pos = interpolate(
      { lat: s.originLat, lng: s.originLng },
      { lat: s.destLat, lng: s.destLng },
      newProgress,
    );

    const updates: Partial<ShipmentRow> = {
      currentLat: pos.lat,
      currentLng: pos.lng,
      progress: newProgress,
    };
    if (newProgress >= 1) {
      updates.status = "delivered";
    }
    await db.update(shipmentsTable).set(updates).where(eq(shipmentsTable.id, id));

    truck.lat = pos.lat;
    truck.lng = pos.lng;
    truck.progress = newProgress;
    truck.status = updates.status ?? truck.status;
    truck.speedKph = Math.max(20, truck.speedKph + (Math.random() - 0.5) * 6);
  }
}

async function injectDisruption(): Promise<void> {
  const trucks = Array.from(state.trucks.values()).filter((t) => t.status === "in_transit");
  if (trucks.length === 0) return;
  const target = trucks[Math.floor(Math.random() * trucks.length)]!;
  const disruption = DISRUPTIONS[Math.floor(Math.random() * DISRUPTIONS.length)]!;
  const [s] = await db.select().from(shipmentsTable).where(eq(shipmentsTable.id, target.id));
  if (!s) return;

  const risk = scoreShipmentRisk(s, {
    trafficLevel: disruption.type === "TRAFFIC_JAM" ? 0.95 : undefined,
    rainIntensity: disruption.type === "WEATHER" ? 0.85 : undefined,
    roadClosureProbability: disruption.type === "ROAD_CLOSURE" ? 0.9 : undefined,
  });

  await db.update(shipmentsTable).set({ riskScore: risk.delayProbability }).where(eq(shipmentsTable.id, s.id));
  target.riskScore = risk.delayProbability;

  if (risk.delayProbability > 0.7) {
    await db.insert(alertsTable).values({
      shipmentId: s.id,
      trackingCode: s.trackingCode,
      type: disruption.type,
      severity: disruption.severity,
      message: `${disruption.message} on shipment ${s.trackingCode}`,
      status: "open",
    });
    state.disruptionsInjected += 1;
  }

  scheduleNextDisruption();
}

function scheduleNextDisruption(): void {
  if (state.disruptionTimer) clearTimeout(state.disruptionTimer);
  if (!state.running) return;
  const delay = 60_000 + Math.random() * 60_000;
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
  }, 3000);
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
  return Array.from(state.trucks.values());
}

export async function reloadTrucks(): Promise<void> {
  await loadTrucks();
}
