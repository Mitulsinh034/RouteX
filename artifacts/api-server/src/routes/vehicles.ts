import { Router, type IRouter } from "express";
import { db, vehiclesTable } from "@workspace/db";
import { CreateVehicleBody } from "@workspace/api-zod";
import { requireAuth } from "../lib/auth";
import { desc } from "drizzle-orm";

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

export default router;
