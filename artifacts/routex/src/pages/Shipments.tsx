import { useState } from "react";
import { Link } from "wouter";
import { useListShipments, getListShipmentsQueryKey } from "@workspace/api-client-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus, MapPin } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const STATUS_OPTIONS = ["all", "in_transit", "delivered", "delayed", "cancelled"];

export default function ShipmentsPage() {
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const params = { page, ...(status !== "all" ? { status } : {}) };
  const { data, isLoading } = useListShipments(params, {
    query: { queryKey: getListShipmentsQueryKey(params) },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Shipments</h1>
          <p className="text-sm text-muted-foreground">All active and historical loads.</p>
        </div>
        <div className="flex items-center gap-3">
          <Select value={status} onValueChange={(v) => { setStatus(v); setPage(1); }}>
            <SelectTrigger className="w-44" data-testid="filter-status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {STATUS_OPTIONS.map((s) => (
                <SelectItem key={s} value={s}>
                  {s.replace("_", " ")}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Link href="/shipments/new">
            <Button data-testid="button-new-shipment">
              <Plus className="mr-2 h-4 w-4" /> New shipment
            </Button>
          </Link>
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/30 text-xs uppercase tracking-[0.18em] text-muted-foreground">
              <tr>
                <th className="px-4 py-3 text-left font-normal">Tracking</th>
                <th className="px-4 py-3 text-left font-normal">Lane</th>
                <th className="px-4 py-3 text-left font-normal">Cargo</th>
                <th className="px-4 py-3 text-right font-normal">Weight</th>
                <th className="px-4 py-3 text-right font-normal">Risk</th>
                <th className="px-4 py-3 text-left font-normal">Status</th>
                <th className="px-4 py-3 text-left font-normal">ETA</th>
                <th className="px-4 py-3 text-right font-normal"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading && (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-sm text-muted-foreground">
                    Loading shipments…
                  </td>
                </tr>
              )}
              {(data?.items ?? []).map((s) => (
                <tr key={s.id} className="hover-elevate cursor-pointer">
                  <td className="px-4 py-3 font-mono text-xs">
                    <Link href={`/shipments/${s.id}`} className="text-primary hover:underline" data-testid={`link-${s.trackingCode}`}>
                      {s.trackingCode}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    {s.origin} → {s.destination}
                  </td>
                  <td className="px-4 py-3 capitalize">{s.cargoType}</td>
                  <td className="px-4 py-3 text-right tabular-nums">{s.weightKg.toFixed(0)} kg</td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    <span className={s.riskScore > 0.6 ? "text-destructive" : s.riskScore > 0.4 ? "text-amber-400" : "text-emerald-400"}>
                      {(s.riskScore * 100).toFixed(0)}%
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={s.status} />
                  </td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">
                    {new Date(s.etaIso).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {(s.status === "in_transit" || s.status === "delayed") && (
                      <Link
                        href={`/track/${s.id}`}
                        className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                        data-testid={`link-track-${s.trackingCode}`}
                      >
                        <MapPin className="h-3 w-3" /> Track
                      </Link>
                    )}
                  </td>
                </tr>
              ))}
              {data && data.items.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-sm text-muted-foreground">
                    No shipments match this filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-muted-foreground">
          <span>{data?.total ?? 0} total</span>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setPage(Math.max(1, page - 1))} disabled={page === 1}>
              Prev
            </Button>
            <span className="tabular-nums">Page {page}</span>
            <Button variant="outline" size="sm" onClick={() => setPage(page + 1)}>
              Next
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    in_transit: "bg-primary/15 text-primary",
    delivered: "bg-emerald-500/15 text-emerald-400",
    delayed: "bg-amber-500/15 text-amber-400",
    cancelled: "bg-destructive/15 text-destructive",
  };
  return (
    <span className={`rounded-full px-2 py-0.5 text-[11px] capitalize ${map[status] ?? "bg-muted text-muted-foreground"}`}>
      {status.replace("_", " ")}
    </span>
  );
}
