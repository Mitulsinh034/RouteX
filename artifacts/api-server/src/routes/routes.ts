import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, shipmentsTable, routeDecisionsTable } from "@workspace/db";
import { OptimizeRoutesBody, DecideRouteBody } from "@workspace/api-zod";
import { requireAuth } from "../lib/auth";
import { optimizeRoutes } from "../lib/routing";

const router: IRouter = Router();
router.use(requireAuth);

router.post("/routes/optimize", async (req, res): Promise<void> => {
  const parsed = OptimizeRoutesBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [s] = await db.select().from(shipmentsTable).where(eq(shipmentsTable.id, parsed.data.shipmentId));
  if (!s) {
    res.status(404).json({ error: "Shipment not found" });
    return;
  }
  const routes = await optimizeRoutes(s);
  res.json({ shipmentId: s.id, routes });
});

router.post("/routes/:id/decide", async (req, res): Promise<void> => {
  const id = Array.isArray(req.params.id) ? req.params.id[0]! : req.params.id;
  const parsed = DecideRouteBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  await db.insert(routeDecisionsTable).values({
    shipmentId: parsed.data.shipmentId,
    chosenRouteId: id,
    reason: parsed.data.reason,
    payload: { route: id },
  });
  res.json({ ok: true });
});

export default router;
