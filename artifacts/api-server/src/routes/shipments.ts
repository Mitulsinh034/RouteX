import { Router, type IRouter } from "express";
import { and, desc, eq } from "drizzle-orm";
import { db, shipmentsTable, telemetryTable, alertsTable } from "@workspace/db";
import { CreateShipmentBody } from "@workspace/api-zod";
import { requireAuth } from "../lib/auth";
import { scoreShipmentRisk } from "../lib/aiScore";
import { reloadTrucks } from "../lib/simulator";
import { getRoadRoute } from "../lib/osrm";

const router: IRouter = Router();
router.use(requireAuth);

const PAGE_SIZE = 20;

function serializeShipment(s: typeof shipmentsTable.$inferSelect) {
  return {
    id: s.id,
    trackingCode: s.trackingCode,
    origin: s.origin,
    destination: s.destination,
    originLat: s.originLat,
    originLng: s.originLng,
    destLat: s.destLat,
    destLng: s.destLng,
    currentLat: s.currentLat,
    currentLng: s.currentLng,
    status: s.status,
    riskScore: s.riskScore,
    priority: s.priority,
    cargoType: s.cargoType,
    weightKg: s.weightKg,
    vehicleId: s.vehicleId ?? null,
    progress: s.progress,
    waypoints: (s.waypoints ?? []) as number[][],
    etaIso: s.etaIso.toISOString(),
    slaIso: s.slaIso.toISOString(),
    createdAt: s.createdAt.toISOString(),
  };
}

router.get("/shipments", async (req, res): Promise<void> => {
  const status = typeof req.query["status"] === "string" ? req.query["status"] : undefined;
  const page = Math.max(1, Number(req.query["page"] ?? 1));
  const where = status ? eq(shipmentsTable.status, status) : undefined;
  const rows = await db
    .select()
    .from(shipmentsTable)
    .where(where)
    .orderBy(desc(shipmentsTable.createdAt))
    .limit(PAGE_SIZE)
    .offset((page - 1) * PAGE_SIZE);
  const all = await db.select({ id: shipmentsTable.id }).from(shipmentsTable).where(where);
  res.json({ items: rows.map(serializeShipment), total: all.length });
});

router.post("/shipments", async (req, res): Promise<void> => {
  const parsed = CreateShipmentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const data = parsed.data;
  const trackingCode = `RX${Math.floor(100000 + Math.random() * 899999)}`;
  const eta = new Date(Date.now() + Math.max(2, data.slaHours - 2) * 60 * 60 * 1000);
  const sla = new Date(Date.now() + data.slaHours * 60 * 60 * 1000);
  const route = await getRoadRoute(data.originLat, data.originLng, data.destLat, data.destLng);

  const [shipment] = await db
    .insert(shipmentsTable)
    .values({
      trackingCode,
      origin: data.origin,
      destination: data.destination,
      originLat: data.originLat,
      originLng: data.originLng,
      destLat: data.destLat,
      destLng: data.destLng,
      currentLat: data.originLat,
      currentLng: data.originLng,
      status: "in_transit",
      riskScore: 0,
      priority: data.priority,
      cargoType: data.cargoType,
      weightKg: data.weightKg,
      progress: 0,
      waypoints: route.waypoints as number[][],
      etaIso: eta,
      slaIso: sla,
    })
    .returning();

  const risk = scoreShipmentRisk(shipment!);
  const [updated] = await db
    .update(shipmentsTable)
    .set({ riskScore: risk.delayProbability })
    .where(eq(shipmentsTable.id, shipment!.id))
    .returning();

  await reloadTrucks();
  res.json(serializeShipment(updated!));
});

router.get("/shipments/:id", async (req, res): Promise<void> => {
  const id = Array.isArray(req.params.id) ? req.params.id[0]! : req.params.id;
  const [s] = await db.select().from(shipmentsTable).where(eq(shipmentsTable.id, id));
  if (!s) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  const telemetry = await db
    .select()
    .from(telemetryTable)
    .where(eq(telemetryTable.shipmentId, id))
    .orderBy(desc(telemetryTable.timestamp))
    .limit(50);
  const linkedAlerts = await db
    .select()
    .from(alertsTable)
    .where(eq(alertsTable.shipmentId, id))
    .orderBy(desc(alertsTable.createdAt))
    .limit(10);
  const risk = scoreShipmentRisk(s);

  const timeline = [
    {
      timestamp: s.createdAt.toISOString(),
      label: "Shipment created",
      detail: `${s.origin} → ${s.destination} · ${s.cargoType} · ${s.weightKg.toFixed(0)}kg`,
    },
    {
      timestamp: new Date(s.createdAt.getTime() + 5 * 60 * 1000).toISOString(),
      label: "Vehicle dispatched",
      detail: s.vehicleId ? `Assigned vehicle ${s.vehicleId.substring(0, 8)}` : "Dispatch confirmed",
    },
    ...linkedAlerts.map((a) => ({
      timestamp: a.createdAt.toISOString(),
      label: a.type.replace("_", " "),
      detail: a.message,
    })),
    {
      timestamp: new Date().toISOString(),
      label: s.status === "delivered" ? "Delivered" : "In transit",
      detail: `Progress ${(s.progress * 100).toFixed(0)}% · current risk ${(risk.delayProbability * 100).toFixed(0)}%`,
    },
  ];

  res.json({
    ...serializeShipment(s),
    telemetry: telemetry.map((t) => ({
      timestamp: t.timestamp.toISOString(),
      lat: t.lat,
      lng: t.lng,
      speedKph: t.speedKph,
      event: t.event,
    })),
    risk,
    timeline,
  });
});

router.delete("/shipments/:id", async (req, res): Promise<void> => {
  const id = Array.isArray(req.params.id) ? req.params.id[0]! : req.params.id;
  await db.delete(shipmentsTable).where(eq(shipmentsTable.id, id));
  await reloadTrucks();
  res.json({ ok: true });
});

router.patch("/shipments/:id/complete", async (req, res): Promise<void> => {
  const id = Array.isArray(req.params.id) ? req.params.id[0]! : req.params.id;
  const [s] = await db.select().from(shipmentsTable).where(eq(shipmentsTable.id, id));
  if (!s) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  const [updated] = await db
    .update(shipmentsTable)
    .set({ status: "delivered", progress: 1, etaIso: new Date() })
    .where(eq(shipmentsTable.id, id))
    .returning();
  await reloadTrucks();
  res.json(serializeShipment(updated!));
});

router.patch("/shipments/:id/cancel", async (req, res): Promise<void> => {
  const id = Array.isArray(req.params.id) ? req.params.id[0]! : req.params.id;
  const [s] = await db.select().from(shipmentsTable).where(eq(shipmentsTable.id, id));
  if (!s) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  const [updated] = await db
    .update(shipmentsTable)
    .set({ status: "cancelled" })
    .where(eq(shipmentsTable.id, id))
    .returning();
  await db
    .update(alertsTable)
    .set({ status: "acknowledged" })
    .where(and(eq(alertsTable.shipmentId, id), eq(alertsTable.status, "open")));
  await reloadTrucks();
  res.json(serializeShipment(updated!));
});

router.get("/shipments/:id/traffic", async (req, res): Promise<void> => {
  const id = Array.isArray(req.params.id) ? req.params.id[0]! : req.params.id;
  const [s] = await db.select().from(shipmentsTable).where(eq(shipmentsTable.id, id));
  if (!s) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  const [latest] = await db
    .select()
    .from(telemetryTable)
    .where(eq(telemetryTable.shipmentId, id))
    .orderBy(desc(telemetryTable.timestamp))
    .limit(1);
  const wps = (s.waypoints ?? []) as number[][];
  let hdx = s.destLng - s.currentLng;
  let hdy = s.destLat - s.currentLat;
  if (wps.length >= 2) {
    let bestIdx = 0;
    let bestDist = Number.POSITIVE_INFINITY;
    for (let i = 0; i < wps.length - 1; i++) {
      const p = wps[i]!;
      const dLat = p[0]! - s.currentLat;
      const dLng = p[1]! - s.currentLng;
      const d = dLat * dLat + dLng * dLng;
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    const next = wps[Math.min(wps.length - 1, bestIdx + 1)]!;
    hdy = next[0]! - s.currentLat;
    hdx = next[1]! - s.currentLng;
  }
  const heading = ((Math.atan2(hdx, hdy) * 180) / Math.PI + 360) % 360;
  const seed = Math.abs(s.id.charCodeAt(0) + s.id.charCodeAt(s.id.length - 1));
  const trafficIndex = Math.min(1, 0.2 + (seed % 70) / 100 + s.riskScore * 0.3);
  const weatherList = [
    { d: "Clear sky", i: "sun" },
    { d: "Partly cloudy", i: "cloud-sun" },
    { d: "Light rain", i: "cloud-rain" },
    { d: "Heavy rain", i: "cloud-pour" },
    { d: "Storm warning", i: "cloud-lightning" },
  ];
  const w = weatherList[Math.min(weatherList.length - 1, Math.floor(s.riskScore * weatherList.length))]!;
  res.json({
    trafficIndex,
    weatherDescription: w.d,
    weatherIcon: w.i,
    speedKph: latest?.speedKph ?? 45,
    heading,
    lastPingAt: (latest?.timestamp ?? new Date()).toISOString(),
  });
});

router.get("/shipments/:id/score", async (req, res): Promise<void> => {
  const id = Array.isArray(req.params.id) ? req.params.id[0]! : req.params.id;
  const [s] = await db.select().from(shipmentsTable).where(eq(shipmentsTable.id, id));
  if (!s) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  res.json(scoreShipmentRisk(s));
});

export default router;

// suppress unused warning for and
void and;
