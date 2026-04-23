import { db, usersTable, vehiclesTable, shipmentsTable, alertsTable } from "@workspace/db";
import { hashPassword } from "./auth";
import { CITIES, CORRIDORS } from "./cities";
import { interpolate } from "./geo";
import { scoreShipmentRisk } from "./aiScore";
import { logger } from "./logger";

const TRUCK_TYPES = ["box", "container", "refrigerated", "flatbed"];
const CARGO_TYPES = ["electronics", "pharma", "textiles", "fmcg", "auto-parts", "perishables"];
const PRIORITIES = ["standard", "high", "critical"];

function rand<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]!;
}

function randTracking(): string {
  return `RX${Math.floor(100000 + Math.random() * 899999)}`;
}

export async function seedIfEmpty(): Promise<void> {
  const existing = await db.select().from(usersTable).limit(1);
  if (existing.length > 0) {
    logger.info("seed: existing data found, skipping");
    return;
  }
  logger.info("seed: bootstrapping demo data");

  await db.insert(usersTable).values({
    email: "demo@routex.ai",
    name: "Demo Operator",
    passwordHash: hashPassword("Demo1234!"),
    role: "admin",
  });

  const vehicles = await db
    .insert(vehiclesTable)
    .values(
      Array.from({ length: 5 }, (_, i) => ({
        plate: `MH-12-${1000 + i}`,
        capacityKg: 5000 + i * 1500,
        fuelEfficiencyKmpl: 6.5 + Math.random() * 3,
        type: rand(TRUCK_TYPES),
        active: true,
      })),
    )
    .returning();

  const shipmentRows: typeof shipmentsTable.$inferInsert[] = [];
  for (let i = 0; i < 15; i += 1) {
    const corridor = rand(CORRIDORS);
    const a = CITIES.find((c) => c.name === corridor.from)!;
    const b = CITIES.find((c) => c.name === corridor.to)!;
    const progress = Math.random() * 0.8;
    const cur = interpolate({ lat: a.lat, lng: a.lng }, { lat: b.lat, lng: b.lng }, progress);
    const eta = new Date(Date.now() + (4 + Math.random() * 20) * 60 * 60 * 1000);
    const sla = new Date(eta.getTime() + (Math.random() > 0.3 ? 1 : -1) * 3 * 60 * 60 * 1000);
    shipmentRows.push({
      trackingCode: randTracking(),
      origin: a.name,
      destination: b.name,
      originLat: a.lat,
      originLng: a.lng,
      destLat: b.lat,
      destLng: b.lng,
      currentLat: cur.lat,
      currentLng: cur.lng,
      status: "in_transit",
      riskScore: 0.3 + Math.random() * 0.5,
      priority: rand(PRIORITIES),
      cargoType: rand(CARGO_TYPES),
      weightKg: Math.round(500 + Math.random() * 4500),
      progress,
      vehicleId: vehicles[i % vehicles.length]!.id,
      etaIso: eta,
      slaIso: sla,
    });
  }
  const insertedShipments = await db.insert(shipmentsTable).values(shipmentRows).returning();

  // Recompute risk
  for (const s of insertedShipments) {
    const r = scoreShipmentRisk(s);
    await db
      .update(shipmentsTable)
      .set({ riskScore: r.delayProbability })
      .where((await import("drizzle-orm")).eq(shipmentsTable.id, s.id));
  }

  const alertSeeds = [
    { type: "TRAFFIC_JAM", severity: "medium", message: "Sustained congestion detected on Mumbai-Pune corridor" },
    { type: "WEATHER", severity: "high", message: "Heavy monsoon advisory — coastal corridors at risk" },
    { type: "ROAD_CLOSURE", severity: "critical", message: "NH48 closed near Surat for 6 hours" },
    { type: "SLA_RISK", severity: "high", message: "Multiple shipments at risk of breaching SLA" },
    { type: "BREAKDOWN", severity: "medium", message: "Vehicle MH-12-1003 reported maintenance flag" },
  ];
  const alertRows: typeof alertsTable.$inferInsert[] = [];
  for (let i = 0; i < 20; i += 1) {
    const seed = rand(alertSeeds);
    const linked = i < 12 ? insertedShipments[i % insertedShipments.length] : null;
    alertRows.push({
      shipmentId: linked ? linked.id : null,
      trackingCode: linked ? linked.trackingCode : null,
      type: seed.type,
      severity: seed.severity,
      message: linked ? `${seed.message} (${linked.trackingCode})` : seed.message,
      status: i < 6 ? "acknowledged" : "open",
      createdAt: new Date(Date.now() - Math.random() * 6 * 60 * 60 * 1000),
    });
  }
  await db.insert(alertsTable).values(alertRows);

  logger.info({ shipments: insertedShipments.length }, "seed: complete");
}
