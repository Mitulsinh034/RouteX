import { doublePrecision, index, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const shipmentsTable = pgTable(
  "shipments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    trackingCode: text("tracking_code").notNull().unique(),
    origin: text("origin").notNull(),
    destination: text("destination").notNull(),
    originLat: doublePrecision("origin_lat").notNull(),
    originLng: doublePrecision("origin_lng").notNull(),
    destLat: doublePrecision("dest_lat").notNull(),
    destLng: doublePrecision("dest_lng").notNull(),
    currentLat: doublePrecision("current_lat").notNull(),
    currentLng: doublePrecision("current_lng").notNull(),
    status: text("status").notNull().default("in_transit"),
    riskScore: doublePrecision("risk_score").notNull().default(0),
    priority: text("priority").notNull().default("standard"),
    cargoType: text("cargo_type").notNull(),
    weightKg: doublePrecision("weight_kg").notNull(),
    progress: doublePrecision("progress").notNull().default(0),
    vehicleId: uuid("vehicle_id"),
    waypoints: jsonb("waypoints").$type<number[][]>().notNull().default([]),
    etaIso: timestamp("eta_iso", { withTimezone: true }).notNull(),
    slaIso: timestamp("sla_iso", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    statusIdx: index("shipments_status_idx").on(t.status),
  }),
);

export type ShipmentRow = typeof shipmentsTable.$inferSelect;
export type InsertShipment = typeof shipmentsTable.$inferInsert;
