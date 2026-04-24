import { Router, type IRouter } from "express";
import { db, vehiclesTable, shipmentsTable } from "@workspace/db";
import { CreateVehicleBody } from "@workspace/api-zod";
import { requireAuth } from "../lib/auth";
import { and, desc, eq, ne } from "drizzle-orm";

const router: IRouter = Router();
router.use(requireAuth);

router.get("/vehicles", async (_req, res): Promise<void> => {
  const rows = await db.select().from(vehiclesTable).orderBy(desc(vehiclesTable.createdAt));
  res.json({
    items: rows.map((v) => ({
      id: v.id,
      plate: v.plate,
      capacityKg: v.capacityKg,
      fuelEfficiencyKmpl: v.fuelEfficiencyKmpl,
      type: v.type,
      active: v.active,
    })),
  });
});

router.post("/vehicles", async (req, res): Promise<void> => {
  const parsed = CreateVehicleBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [v] = await db
    .insert(vehiclesTable)
    .values({ ...parsed.data, active: true })
    .returning();
  res.json({
    id: v!.id,
    plate: v!.plate,
    capacityKg: v!.capacityKg,
    fuelEfficiencyKmpl: v!.fuelEfficiencyKmpl,
    type: v!.type,
    active: v!.active,
  });
});

router.delete("/vehicles/:id", async (req, res): Promise<void> => {
  const id = Array.isArray(req.params.id) ? req.params.id[0]! : req.params.id;
  const active = await db
    .select({ id: shipmentsTable.id })
    .from(shipmentsTable)
    .where(and(eq(shipmentsTable.vehicleId, id), ne(shipmentsTable.status, "delivered"), ne(shipmentsTable.status, "cancelled")));
  if (active.length > 0) {
    res.status(409).json({
      error: `Vehicle has ${active.length} active shipment${active.length === 1 ? "" : "s"}. Complete or cancel them first.`,
      activeShipments: active.length,
    });
    return;
  }
  await db.update(vehiclesTable).set({ active: false }).where(eq(vehiclesTable.id, id));
  await db.delete(vehiclesTable).where(eq(vehiclesTable.id, id));
  res.json({ ok: true });
});

export default router;
