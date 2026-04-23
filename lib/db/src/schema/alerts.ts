import { index, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const alertsTable = pgTable(
  "alerts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shipmentId: uuid("shipment_id"),
    trackingCode: text("tracking_code"),
    type: text("type").notNull(),
    severity: text("severity").notNull(),
    message: text("message").notNull(),
    status: text("status").notNull().default("open"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => ({
    statusIdx: index("alerts_status_idx").on(t.status),
  }),
);

export type AlertRow = typeof alertsTable.$inferSelect;
export type InsertAlert = typeof alertsTable.$inferInsert;
