import type { ShipmentRow } from "@workspace/db";
import { haversineKm } from "./geo";
import { scoreShipmentRisk } from "./aiScore";
import { getRoadRoute } from "./osrm";

const FUEL_PRICE = Number(process.env["FUEL_PRICE_PER_LITER"] ?? 106);
const DRIVER_HOURLY = Number(process.env["DRIVER_HOURLY_WAGE"] ?? 80);
const SLA_PENALTY = Number(process.env["SLA_PENALTY_RATE_PER_HOUR"] ?? 500);

export interface RouteWaypoint {
  lat: number;
  lng: number;
  name: string;
}
export interface CostBreakdown {
  fuel: number;
  driver: number;
  toll: number;
  slaPenalty: number;
  total: number;
}
export interface RouteOption {
  id: string;
  label: string;
  waypoints: RouteWaypoint[];
  polyline: number[][];
  distanceKm: number;
  estimatedTimeMin: number;
  riskScore: number;
  etaIso: string;
  cost: CostBreakdown;
  recommendation: string;
}

interface RouteVariantSpec {
  id: string;
  label: string;
  recommendation: string;
  riskMultiplier: number;
  tollRupees: number;
  fuelEfficiencyKmpl: number;
  speedKph: number;
  viaOffsetKm: number;
  excludeMotorway: boolean;
}

const VARIANTS: RouteVariantSpec[] = [
  {
    id: "primary",
    label: "Recommended",
    recommendation: "Lowest expected total cost on the standard road network.",
    riskMultiplier: 1.0,
    tollRupees: 320,
    fuelEfficiencyKmpl: 8.5,
    speedKph: 55,
    viaOffsetKm: 0,
    excludeMotorway: false,
  },
  {
    id: "fastest",
    label: "Fastest",
    recommendation: "Detours via an inland waypoint to use a faster expressway corridor.",
    riskMultiplier: 0.75,
    tollRupees: 780,
    fuelEfficiencyKmpl: 7.2,
    speedKph: 72,
    viaOffsetKm: 35,
    excludeMotorway: false,
  },
  {
    id: "low-risk",
    label: "Low-risk reroute",
    recommendation: "Avoids motorways for the most weather-resilient corridor.",
    riskMultiplier: 0.55,
    tollRupees: 180,
    fuelEfficiencyKmpl: 9.0,
    speedKph: 48,
    viaOffsetKm: 0,
    excludeMotorway: true,
  },
];

function offsetMidpoint(
  oLat: number,
  oLng: number,
  dLat: number,
  dLng: number,
  perpKm: number,
): { lat: number; lng: number } {
  const midLat = (oLat + dLat) / 2;
  const midLng = (oLng + dLng) / 2;
  const dx = dLng - oLng;
  const dy = dLat - oLat;
  const len = Math.sqrt(dx * dx + dy * dy) || 1;
  const px = -dy / len;
  const py = dx / len;
  const degPerKm = 1 / 111;
  return {
    lat: midLat + py * perpKm * degPerKm,
    lng: midLng + px * perpKm * degPerKm,
  };
}

export async function optimizeRoutes(s: ShipmentRow): Promise<RouteOption[]> {
  const baseRisk = scoreShipmentRisk(s).delayProbability;
  const slaTime = new Date(s.slaIso).getTime();

  const results: RouteOption[] = [];
  for (const v of VARIANTS) {
    const opts: { via?: { lat: number; lng: number }; excludeMotorway?: boolean } = {};
    if (v.viaOffsetKm !== 0) {
      opts.via = offsetMidpoint(s.originLat, s.originLng, s.destLat, s.destLng, v.viaOffsetKm);
    }
    if (v.excludeMotorway) opts.excludeMotorway = true;

    const route = await getRoadRoute(s.originLat, s.originLng, s.destLat, s.destLng, opts);
    const distanceKmRaw = route.fallback
      ? haversineKm({ lat: s.originLat, lng: s.originLng }, { lat: s.destLat, lng: s.destLng })
      : route.distanceMeters / 1000;
    const distanceKm = Math.max(5, distanceKmRaw);
    const estimatedTimeMin = Math.round((distanceKm / v.speedKph) * 60);
    const fuelLiters = distanceKm / v.fuelEfficiencyKmpl;
    const fuel = Math.round(fuelLiters * FUEL_PRICE);
    const driver = Math.round((estimatedTimeMin / 60) * DRIVER_HOURLY);
    const toll = v.tollRupees;
    const eta = new Date(Date.now() + estimatedTimeMin * 60 * 1000);
    const overrunHours = Math.max(0, (eta.getTime() - slaTime) / (1000 * 60 * 60));
    const slaPenalty = Math.round(overrunHours * SLA_PENALTY);
    const total = fuel + driver + toll + slaPenalty;

    const namedWaypoints: RouteWaypoint[] = [
      { lat: s.originLat, lng: s.originLng, name: s.origin },
    ];
    if (opts.via) {
      namedWaypoints.push({ lat: opts.via.lat, lng: opts.via.lng, name: `${v.label} corridor` });
    }
    namedWaypoints.push({ lat: s.destLat, lng: s.destLng, name: s.destination });

    results.push({
      id: v.id,
      label: v.label,
      waypoints: namedWaypoints,
      polyline: route.waypoints as number[][],
      distanceKm: Number(distanceKm.toFixed(1)),
      estimatedTimeMin,
      riskScore: Number(Math.min(0.99, baseRisk * v.riskMultiplier).toFixed(3)),
      etaIso: eta.toISOString(),
      cost: { fuel, driver, toll, slaPenalty, total },
      recommendation: v.recommendation,
    });
  }
  return results;
}
