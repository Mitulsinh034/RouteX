import { Router, type IRouter } from "express";
import { ne } from "drizzle-orm";
import {
  db,
  shipmentsTable,
  vehiclesTable,
  alertsTable,
  telemetryTable,
  routeDecisionsTable,
  usersTable,
} from "@workspace/db";
import { requireAuth } from "../lib/auth";
import { reloadTrucks } from "../lib/simulator";

const router: IRouter = Router();
router.use(requireAuth);

router.post("/admin/reset", async (req, res): Promise<void> => {
  const user = (req as unknown as { user?: { email: string; role: string } }).user;
  if (!user || (user.role !== "admin" && user.email !== "demo@routex.ai")) {
    res.status(403).json({ error: "Admin or demo account required" });
    return;
  }
  await db.delete(telemetryTable);
  await db.delete(routeDecisionsTable);
  await db.delete(alertsTable);
  await db.delete(shipmentsTable);
  await db.delete(vehiclesTable);
  await db.delete(usersTable).where(ne(usersTable.email, user.email));
  await reloadTrucks();
  res.json({ ok: true });
});

export default router;
