import { jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const routeDecisionsTable = pgTable("route_decisions", {
  id: uuid("id").primaryKey().defaultRandom(),
  shipmentId: uuid("shipment_id").notNull(),
  chosenRouteId: text("chosen_route_id").notNull(),
  reason: text("reason").notNull(),
  payload: jsonb("payload"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type RouteDecision = typeof routeDecisionsTable.$inferSelect;
