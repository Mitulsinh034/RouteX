import type { ShipmentRow } from "@workspace/db";
import { haversineKm, offsetWaypoint } from "./geo";
import { scoreShipmentRisk } from "./aiScore";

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
  offsetKm: number;
  speedKph: number;
  riskMultiplier: number;
  tollRupees: number;
  fuelEfficiencyKmpl: number;
  distanceMultiplier: number;
}

const VARIANTS: RouteVariantSpec[] = [
  {
    id: "primary",
    label: "Recommended",
    recommendation: "Lowest expected total cost with reliable SLA buffer.",
    offsetKm: 0,
    speedKph: 55,
    riskMultiplier: 1.0,
    tollRupees: 320,
    fuelEfficiencyKmpl: 8.5,
    distanceMultiplier: 1.0,
  },
  {
    id: "fastest",
    label: "Fastest",
    recommendation: "Shortest ETA via expressway — higher tolls but minimal SLA risk.",
    offsetKm: 12,
    speedKph: 72,
    riskMultiplier: 0.7,
    tollRupees: 780,
    fuelEfficiencyKmpl: 7.2,
    distanceMultiplier: 1.08,
  },
  {
    id: "low-risk",
    label: "Low-risk reroute",
    recommendation: "Bypasses high-risk corridor; longer but most weather-resilient.",
    offsetKm: -18,
    speedKph: 48,
    riskMultiplier: 0.55,
    tollRupees: 180,
    fuelEfficiencyKmpl: 9.0,
    distanceMultiplier: 1.18,
  },
];

export function optimizeRoutes(s: ShipmentRow): RouteOption[] {
  const baseRisk = scoreShipmentRisk(s).delayProbability;
  const baseDistance = haversineKm(
    { lat: s.originLat, lng: s.originLng },
    { lat: s.destLat, lng: s.destLng },
  );

  return VARIANTS.map((v) => {
    const distanceKm = Math.max(5, baseDistance * v.distanceMultiplier);
    const estimatedTimeMin = Math.round((distanceKm / v.speedKph) * 60);
    const fuelLiters = distanceKm / v.fuelEfficiencyKmpl;
    const fuel = Math.round(fuelLiters * FUEL_PRICE);
    const driver = Math.round((estimatedTimeMin / 60) * DRIVER_HOURLY);
    const toll = v.tollRupees;
    const eta = new Date(Date.now() + estimatedTimeMin * 60 * 1000);
    const slaTime = new Date(s.slaIso).getTime();
    const overrunHours = Math.max(0, (eta.getTime() - slaTime) / (1000 * 60 * 60));
    const slaPenalty = Math.round(overrunHours * SLA_PENALTY);
    const total = fuel + driver + toll + slaPenalty;

    const mid1 = offsetWaypoint(
      { lat: s.originLat, lng: s.originLng },
      { lat: s.destLat, lng: s.destLng },
      0.33,
      v.offsetKm,
    );
    const mid2 = offsetWaypoint(
      { lat: s.originLat, lng: s.originLng },
      { lat: s.destLat, lng: s.destLng },
      0.66,
      v.offsetKm * 0.6,
    );

    const waypoints: RouteWaypoint[] = [
      { lat: s.originLat, lng: s.originLng, name: s.origin },
      { lat: mid1.lat, lng: mid1.lng, name: `${v.label} waypoint A` },
      { lat: mid2.lat, lng: mid2.lng, name: `${v.label} waypoint B` },
      { lat: s.destLat, lng: s.destLng, name: s.destination },
    ];

    return {
      id: v.id,
      label: v.label,
      waypoints,
      distanceKm: Number(distanceKm.toFixed(1)),
      estimatedTimeMin,
      riskScore: Number(Math.min(0.99, baseRisk * v.riskMultiplier).toFixed(3)),
      etaIso: eta.toISOString(),
      cost: { fuel, driver, toll, slaPenalty, total },
      recommendation: v.recommendation,
    };
  });
}
