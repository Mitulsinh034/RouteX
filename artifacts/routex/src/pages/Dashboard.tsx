import { useState } from "react";
import {
  useGetKpi,
  getGetKpiQueryKey,
  useFleetLive,
  getFleetLiveQueryKey,
  useListAlerts,
  getListAlertsQueryKey,
  useGetCorridors,
  getGetCorridorsQueryKey,
} from "@workspace/api-client-react";
import { FleetMap } from "@/components/FleetMap";
import { RouteComparisonModal } from "@/components/RouteComparisonModal";
import { Card } from "@/components/ui/card";
import { motion } from "framer-motion";
import { TrendingUp, Activity, ShieldAlert, Wallet } from "lucide-react";

export default function DashboardPage() {
  const { data: kpi } = useGetKpi({ query: { queryKey: getGetKpiQueryKey(), refetchInterval: 15000 } });
  const { data: fleet } = useFleetLive({ query: { queryKey: getFleetLiveQueryKey(), refetchInterval: 3000 } });
  const { data: alerts } = useListAlerts(undefined, {
    query: { queryKey: getListAlertsQueryKey(), refetchInterval: 10000 },
  });
  const { data: corridors } = useGetCorridors({ query: { queryKey: getGetCorridorsQueryKey() } });

  const [optimizeId, setOptimizeId] = useState<string | null>(null);

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Mission Control</h1>
          <p className="text-sm text-muted-foreground">Live telemetry, risk, and decisions across your fleet.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Kpi
          icon={<Activity className="h-4 w-4" />}
          label="Active shipments"
          value={kpi ? kpi.activeShipments.toString() : "—"}
          accent="text-primary"
        />
        <Kpi
          icon={<TrendingUp className="h-4 w-4" />}
          label="On-time rate"
          value={kpi ? `${(kpi.onTimeRate * 100).toFixed(1)}%` : "—"}
          accent="text-emerald-400"
        />
        <Kpi
          icon={<ShieldAlert className="h-4 w-4" />}
          label="Avg risk"
          value={kpi ? `${(kpi.avgRisk * 100).toFixed(0)}%` : "—"}
          accent="text-amber-400"
        />
        <Kpi
          icon={<Wallet className="h-4 w-4" />}
          label="Saved today"
          value={kpi ? `₹${kpi.costSavedToday.toLocaleString()}` : "—"}
          accent="text-emerald-400"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:h-[560px] lg:grid-cols-3">
        <Card className="flex flex-col overflow-hidden lg:col-span-2">
          <div className="flex items-center justify-between border-b border-border px-5 py-3">
            <div>
              <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Live fleet</p>
              <p className="text-sm font-medium">
                {fleet?.trucks.length ?? 0} trucks · updated {fleet ? new Date(fleet.timestamp).toLocaleTimeString() : "—"}
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <Legend color="#34d399" label="Low" />
              <Legend color="#fbbf24" label="Medium" />
              <Legend color="#f87171" label="High" />
            </div>
          </div>
          <div className="relative min-h-[420px] flex-1">
            <FleetMap trucks={fleet?.trucks ?? []} onOptimize={setOptimizeId} />
          </div>
        </Card>

        <Card className="flex flex-col overflow-hidden">
          <div className="border-b border-border px-5 py-3">
            <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Open alerts</p>
            <p className="text-sm font-medium">Most recent telemetry events</p>
          </div>
          <div className="flex-1 divide-y divide-border overflow-y-auto">
            {(alerts?.items ?? []).slice(0, 8).map((a) => (
              <div key={a.id} className="px-5 py-3 text-sm hover-elevate">
                <div className="flex items-center justify-between">
                  <span className="text-xs uppercase tracking-[0.18em] text-muted-foreground">{a.type.replace("_", " ")}</span>
                  <SeverityDot severity={a.severity} />
                </div>
                <p className="mt-1 line-clamp-2 text-foreground">{a.message}</p>
                <p className="mt-1 text-[10px] text-muted-foreground">
                  {new Date(a.createdAt).toLocaleTimeString()} {a.trackingCode ? ` · ${a.trackingCode}` : ""}
                </p>
              </div>
            ))}
            {alerts && alerts.items.length === 0 && (
              <div className="flex h-32 items-center justify-center text-xs text-muted-foreground">All clear</div>
            )}
          </div>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="border-b border-border px-5 py-3">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Top corridors</p>
          <p className="text-sm font-medium">Risk-weighted lane health</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
              <tr>
                <th className="px-5 py-3 text-left font-normal">Corridor</th>
                <th className="px-5 py-3 text-right font-normal">Volume</th>
                <th className="px-5 py-3 text-right font-normal">Avg risk</th>
                <th className="px-5 py-3 text-right font-normal">Avg delay</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {(corridors?.items ?? []).map((c) => (
                <tr key={c.name} className="hover-elevate">
                  <td className="px-5 py-3">{c.name}</td>
                  <td className="px-5 py-3 text-right tabular-nums">{c.volume}</td>
                  <td className="px-5 py-3 text-right tabular-nums">
                    <span className={c.avgRisk > 0.6 ? "text-destructive" : c.avgRisk > 0.4 ? "text-amber-400" : "text-emerald-400"}>
                      {(c.avgRisk * 100).toFixed(0)}%
                    </span>
                  </td>
                  <td className="px-5 py-3 text-right tabular-nums">{c.avgDelayMin} min</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <RouteComparisonModal shipmentId={optimizeId} open={!!optimizeId} onClose={() => setOptimizeId(null)} />
    </div>
  );
}

function Kpi({ icon, label, value, accent }: { icon: React.ReactNode; label: string; value: string; accent: string }) {
  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">{label}</p>
        <span className={accent}>{icon}</span>
      </div>
      <motion.p
        key={value}
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        className="mt-3 text-3xl font-semibold tabular-nums tracking-tight"
      >
        {value}
      </motion.p>
    </Card>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className="h-2 w-2 rounded-full" style={{ background: color }} />
      {label}
    </span>
  );
}

function SeverityDot({ severity }: { severity: string }) {
  const color =
    severity === "critical" ? "#f87171" : severity === "high" ? "#fb923c" : severity === "medium" ? "#fbbf24" : "#94a3b8";
  return <span className="h-2 w-2 rounded-full" style={{ background: color }} />;
}
