import { Router, type IRouter } from "express";
import { db, shipmentsTable } from "@workspace/db";
import { RunSimulationBody } from "@workspace/api-zod";
import { requireAuth } from "../lib/auth";
import { startSimulator, stopSimulator, getStatus, getLiveTrucks, reloadTrucks } from "../lib/simulator";
import { scoreShipmentRisk } from "../lib/aiScore";
import { interpolate } from "../lib/geo";

const router: IRouter = Router();
router.use(requireAuth);

router.post("/simulation/run", async (req, res): Promise<void> => {
  const parsed = RunSimulationBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const ctx = parsed.data;
  const shipments = await db.select().from(shipmentsTable);
  const baselineRisk = shipments.map((s) => scoreShipmentRisk(s).delayProbability);
  const projectedRisks = shipments.map((s) =>
    scoreShipmentRisk(s, {
      rainIntensity: ctx.rainIntensity,
      trafficLevel: ctx.trafficLevel,
      stormProbability: ctx.stormProbability,
      roadClosureProbability: ctx.roadClosureProbability,
    }),
  );
  const baselineCost = Math.round(
    baselineRisk.reduce((a, r) => a + 5000 + r * 8000, 0) / Math.max(1, baselineRisk.length),
  );
  const costProjection = Math.round(
    projectedRisks.reduce((a, r) => a + 5000 + r.delayProbability * 8000, 0) /
      Math.max(1, projectedRisks.length),
  );
  const affectedShipments = projectedRisks.filter((r) => r.delayProbability > 0.6).length;
  const avgDelayMin = Math.round(
    projectedRisks.reduce((a, r) => a + r.expectedDelayMin, 0) / Math.max(1, projectedRisks.length),
  );

  const heatmap = shipments.slice(0, 30).map((s, i) => {
    const t = (i % 5) / 5;
    const pos = interpolate(
      { lat: s.originLat, lng: s.originLng },
      { lat: s.destLat, lng: s.destLng },
      0.3 + t * 0.4,
    );
    return {
      lat: pos.lat,
      lng: pos.lng,
      intensity: Number(projectedRisks[i]!.delayProbability.toFixed(3)),
    };
  });

  const reallocationSuggestion =
    costProjection > baselineCost * 1.15
      ? `Reroute ${affectedShipments} shipments away from "${ctx.affectedCorridor}" via low-risk corridor — projected savings ₹${(costProjection - baselineCost).toLocaleString()}`
      : `Maintain current allocation; impact on "${ctx.affectedCorridor}" within tolerance.`;

  res.json({
    delayHeatmap: heatmap,
    costProjection,
    baselineCost,
    reallocationSuggestion,
    affectedShipments,
    avgDelayMin,
  });
});

router.post("/simulator/start", async (_req, res): Promise<void> => {
  await startSimulator();
  res.json(getStatus());
});

router.post("/simulator/stop", (_req, res) => {
  stopSimulator();
  res.json(getStatus());
});

router.get("/simulator/status", (_req, res) => {
  res.json(getStatus());
});

router.get("/fleet/live", async (_req, res): Promise<void> => {
  if (getLiveTrucks().length === 0) {
    await reloadTrucks();
  }
  res.json({ timestamp: new Date().toISOString(), trucks: getLiveTrucks() });
});

export default router;
