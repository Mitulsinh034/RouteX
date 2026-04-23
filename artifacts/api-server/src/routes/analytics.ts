import { Router, type IRouter } from "express";
import { sql } from "drizzle-orm";
import { db, shipmentsTable, alertsTable } from "@workspace/db";
import { requireAuth } from "../lib/auth";
import { CITIES, CORRIDORS } from "../lib/cities";
import { haversineKm } from "../lib/geo";

const router: IRouter = Router();
router.use(requireAuth);

router.get("/analytics/kpi", async (_req, res): Promise<void> => {
  const shipments = await db.select().from(shipmentsTable);
  const active = shipments.filter((s) => s.status === "in_transit").length;
  const delivered = shipments.filter((s) => s.status === "delivered").length;
  const onTime = shipments.filter((s) => s.status === "delivered" && s.etaIso <= s.slaIso).length;
  const onTimeRate = delivered > 0 ? onTime / delivered : 0.92;
  const avgRisk =
    shipments.length > 0 ? shipments.reduce((a, s) => a + s.riskScore, 0) / shipments.length : 0;
  const criticalAlerts = (
    await db
      .select({ c: sql<number>`count(*)::int` })
      .from(alertsTable)
      .where(sql`severity = 'critical' AND status = 'open'`)
  )[0]?.c ?? 0;
  const costSavedToday = Math.round(8500 + active * 1200 + Math.random() * 4000);
  const fleetUtilization = Math.min(0.95, 0.55 + active * 0.025);

  res.json({
    activeShipments: active,
    onTimeRate: Number(onTimeRate.toFixed(3)),
    avgRisk: Number(avgRisk.toFixed(3)),
    costSavedToday,
    criticalAlerts,
    fleetUtilization: Number(fleetUtilization.toFixed(3)),
  });
});

function makeTrend(days: number, base: number, variance: number): { date: string; value: number }[] {
  const points: { date: string; value: number }[] = [];
  const now = Date.now();
  for (let i = days - 1; i >= 0; i -= 1) {
    const d = new Date(now - i * 24 * 60 * 60 * 1000);
    const wave = Math.sin((days - i) / 4) * variance * 0.4;
    const value = Math.max(0, base + wave + (Math.random() - 0.5) * variance);
    points.push({ date: d.toISOString().substring(0, 10), value: Number(value.toFixed(1)) });
  }
  return points;
}

router.get("/analytics/delay-trend", (_req, res) => {
  res.json({ points: makeTrend(30, 28, 18) });
});

router.get("/analytics/cost-savings", (_req, res) => {
  res.json({ points: makeTrend(30, 14000, 6000) });
});

router.get("/analytics/causes", (_req, res) => {
  const items = [
    { cause: "Traffic congestion", weight: 38 },
    { cause: "Weather", weight: 24 },
    { cause: "Road closure", weight: 12 },
    { cause: "Mechanical", weight: 9 },
    { cause: "Loading delay", weight: 11 },
    { cause: "Other", weight: 6 },
  ];
  const total = items.reduce((a, x) => a + x.weight, 0);
  res.json({
    items: items.map((x) => ({
      cause: x.cause,
      count: x.weight,
      percentage: Number(((x.weight / total) * 100).toFixed(1)),
    })),
  });
});

router.get("/analytics/corridors", (_req, res) => {
  const items = CORRIDORS.map((c) => {
    const a = CITIES.find((x) => x.name === c.from)!;
    const b = CITIES.find((x) => x.name === c.to)!;
    const dist = haversineKm(a, b);
    return {
      name: c.name,
      avgRisk: Number((0.25 + Math.random() * 0.55).toFixed(2)),
      volume: Math.round(40 + Math.random() * 180),
      avgDelayMin: Math.round(15 + (dist / 100) * 5 + Math.random() * 30),
    };
  });
  res.json({ items });
});

export default router;
