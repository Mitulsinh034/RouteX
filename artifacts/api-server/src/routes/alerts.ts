import { Router, type IRouter } from "express";
import { desc, eq, sql } from "drizzle-orm";
import { db, alertsTable } from "@workspace/db";
import { requireAuth } from "../lib/auth";

const router: IRouter = Router();
router.use(requireAuth);

router.get("/alerts", async (req, res): Promise<void> => {
  const status = typeof req.query["status"] === "string" ? req.query["status"] : undefined;
  const where = status ? eq(alertsTable.status, status) : undefined;
  const rows = await db
    .select()
    .from(alertsTable)
    .where(where)
    .orderBy(desc(alertsTable.createdAt))
    .limit(200);
  res.json({
    items: rows.map((a) => ({
      id: a.id,
      shipmentId: a.shipmentId,
      trackingCode: a.trackingCode,
      type: a.type,
      severity: a.severity,
      message: a.message,
      status: a.status,
      createdAt: a.createdAt.toISOString(),
    })),
    total: rows.length,
  });
});

router.get("/alerts/summary", async (_req, res): Promise<void> => {
  const rows = await db
    .select({ severity: alertsTable.severity, status: alertsTable.status, count: sql<number>`count(*)::int` })
    .from(alertsTable)
    .groupBy(alertsTable.severity, alertsTable.status);
  let critical = 0,
    high = 0,
    medium = 0,
    low = 0,
    unacknowledged = 0;
  for (const r of rows) {
    if (r.severity === "critical") critical += r.count;
    if (r.severity === "high") high += r.count;
    if (r.severity === "medium") medium += r.count;
    if (r.severity === "low") low += r.count;
    if (r.status === "open") unacknowledged += r.count;
  }
  res.json({ critical, high, medium, low, unacknowledged });
});

router.post("/alerts/:id/acknowledge", async (req, res): Promise<void> => {
  const id = Array.isArray(req.params.id) ? req.params.id[0]! : req.params.id;
  await db.update(alertsTable).set({ status: "acknowledged" }).where(eq(alertsTable.id, id));
  res.json({ ok: true });
});

export default router;
