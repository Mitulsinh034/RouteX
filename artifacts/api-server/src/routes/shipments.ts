import { Router, type IRouter } from "express";
import { and, desc, eq } from "drizzle-orm";
import { db, shipmentsTable, telemetryTable, alertsTable } from "@workspace/db";
import { CreateShipmentBody } from "@workspace/api-zod";
import { requireAuth } from "../lib/auth";
import { scoreShipmentRisk } from "../lib/aiScore";
import { reloadTrucks } from "../lib/simulator";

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
