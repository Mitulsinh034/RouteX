import {
  useGetDelayTrend,
  getGetDelayTrendQueryKey,
  useGetCostSavings,
  getGetCostSavingsQueryKey,
  useGetDelayCauses,
  getGetDelayCausesQueryKey,
  useGetCorridors,
  getGetCorridorsQueryKey,
} from "@workspace/api-client-react";
import { Card } from "@/components/ui/card";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";

const PIE_COLORS = ["#34d399", "#fbbf24", "#f87171", "#60a5fa", "#a78bfa", "#fb923c"];

export default function AnalyticsPage() {
  const { data: trend } = useGetDelayTrend({ query: { queryKey: getGetDelayTrendQueryKey() } });
  const { data: cost } = useGetCostSavings({ query: { queryKey: getGetCostSavingsQueryKey() } });
  const { data: causes } = useGetDelayCauses({ query: { queryKey: getGetDelayCausesQueryKey() } });
  const { data: corridors } = useGetCorridors({ query: { queryKey: getGetCorridorsQueryKey() } });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Analytics</h1>
        <p className="text-sm text-muted-foreground">30-day operational health.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Delay trend</p>
          <p className="text-sm font-medium">Avg delay (min) per day</p>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trend?.points ?? []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid #1f2937" }} />
                <Line type="monotone" dataKey="value" stroke="#60a5fa" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Cost savings</p>
          <p className="text-sm font-medium">₹ saved by AI rerouting</p>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={cost?.points ?? []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid #1f2937" }} />
                <Bar dataKey="value" fill="#34d399" radius={3} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Delay causes</p>
          <p className="text-sm font-medium">Root cause distribution</p>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={causes?.items ?? []} dataKey="count" nameKey="cause" outerRadius={90} innerRadius={50}>
                  {(causes?.items ?? []).map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                </Pie>
                <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid #1f2937" }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="overflow-hidden">
          <div className="border-b border-border px-5 py-3">
            <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Corridor health</p>
            <p className="text-sm font-medium">Risk-weighted lanes</p>
          </div>
          <table className="w-full text-sm">
            <thead className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
              <tr>
                <th className="px-5 py-3 text-left font-normal">Corridor</th>
                <th className="px-5 py-3 text-right font-normal">Volume</th>
                <th className="px-5 py-3 text-right font-normal">Risk</th>
                <th className="px-5 py-3 text-right font-normal">Delay</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {(corridors?.items ?? []).map((c) => (
                <tr key={c.name} className="hover-elevate">
                  <td className="px-5 py-3">{c.name}</td>
                  <td className="px-5 py-3 text-right tabular-nums">{c.volume}</td>
                  <td className="px-5 py-3 text-right tabular-nums">{(c.avgRisk * 100).toFixed(0)}%</td>
                  <td className="px-5 py-3 text-right tabular-nums">{c.avgDelayMin} min</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>
    </div>
  );
}
