import type { ShipmentRow } from "@workspace/db";

export interface ShapValue {
  name: string;
  value: number;
  impact: number;
}

export interface RiskScoreResult {
  delayProbability: number;
  expectedDelayMin: number;
  confidence: number;
  topFactors: ShapValue[];
  baseValue: number;
}

export interface SimContext {
  rainIntensity?: number;
  trafficLevel?: number;
  stormProbability?: number;
  roadClosureProbability?: number;
}

const sigmoid = (x: number): number => 1 / (1 + Math.exp(-x));

function corridorRisk(originLat: number, destLat: number): number {
  // High-density corridors have higher base risk
  const meanLat = (originLat + destLat) / 2;
  return 0.2 + Math.abs(Math.sin(meanLat * 0.7)) * 0.4;
}

function priorityWeight(priority: string): number {
  if (priority === "critical") return 0.4;
  if (priority === "high") return 0.2;
  return 0;
}

function weightFactor(weightKg: number): number {
  return Math.min(weightKg / 5000, 1) * 0.25;
}

function slaPressure(slaIso: Date | string): number {
  const slaTime = new Date(slaIso).getTime();
  const now = Date.now();
  const hoursLeft = (slaTime - now) / (1000 * 60 * 60);
  if (hoursLeft <= 0) return 1.5;
  if (hoursLeft < 2) return 1.0;
  if (hoursLeft < 6) return 0.5;
  if (hoursLeft < 24) return 0.2;
  return 0;
}

export function scoreShipmentRisk(s: ShipmentRow, ctx: SimContext = {}): RiskScoreResult {
  const traffic = ctx.trafficLevel ?? 0.4 + Math.random() * 0.3;
  const rain = ctx.rainIntensity ?? Math.random() * 0.5;
  const storm = ctx.stormProbability ?? Math.random() * 0.2;
  const closure = ctx.roadClosureProbability ?? Math.random() * 0.15;
  const corridor = corridorRisk(s.originLat, s.destLat);
  const prio = priorityWeight(s.priority);
  const weight = weightFactor(s.weightKg);
  const sla = slaPressure(s.slaIso);

  const baseValue = -1.2;
  const linear =
    baseValue +
    1.6 * traffic +
    1.4 * rain +
    1.8 * storm +
    2.0 * closure +
    1.1 * corridor +
    1.5 * sla +
    0.9 * prio +
    0.7 * weight;

  const delayProbability = Math.max(0.02, Math.min(0.98, sigmoid(linear)));
  const expectedDelayMin = Math.round(delayProbability * 95 + corridor * 20 + sla * 25);
  const confidence = Math.max(0.55, Math.min(0.96, 0.6 + Math.abs(linear) * 0.08));

  const factors: ShapValue[] = [
    { name: "Traffic congestion", value: traffic, impact: 1.6 * traffic },
    { name: "Rain intensity", value: rain, impact: 1.4 * rain },
    { name: "Storm probability", value: storm, impact: 1.8 * storm },
    { name: "Road closures", value: closure, impact: 2.0 * closure },
    { name: "Corridor risk", value: corridor, impact: 1.1 * corridor },
    { name: "SLA pressure", value: sla, impact: 1.5 * sla },
    { name: "Priority surcharge", value: prio, impact: 0.9 * prio },
    { name: "Weight load", value: weight, impact: 0.7 * weight },
  ]
    .map((f) => ({ ...f, impact: Number(f.impact.toFixed(3)), value: Number(f.value.toFixed(3)) }))
    .sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact))
    .slice(0, 5);

  return {
    delayProbability: Number(delayProbability.toFixed(3)),
    expectedDelayMin,
    confidence: Number(confidence.toFixed(3)),
    topFactors: factors,
    baseValue,
  };
}
