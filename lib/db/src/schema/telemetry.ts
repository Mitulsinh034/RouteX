import { doublePrecision, index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const telemetryTable = pgTable(
  "telemetry",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shipmentId: uuid("shipment_id").notNull(),
    lat: doublePrecision("lat").notNull(),
    lng: doublePrecision("lng").notNull(),
    speedKph: doublePrecision("speed_kph").notNull(),
    event: text("event").notNull().default("ping"),
    timestamp: timestamp("timestamp", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    shipmentIdx: index("telemetry_shipment_ts_idx").on(t.shipmentId, t.timestamp),
  }),
);

export type TelemetryRow = typeof telemetryTable.$inferSelect;
