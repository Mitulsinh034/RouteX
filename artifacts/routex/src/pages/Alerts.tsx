import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListAlerts,
  getListAlertsQueryKey,
  useAcknowledgeAlert,
  type Alert,
} from "@workspace/api-client-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Download } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const STATUSES = ["all", "open", "acknowledged"];

export default function AlertsPage() {
  const [status, setStatus] = useState("all");
  const params = status !== "all" ? { status } : undefined;
  const { data, isLoading } = useListAlerts(params, {
    query: { queryKey: getListAlertsQueryKey(params), refetchInterval: 10000 },
  });
  const queryClient = useQueryClient();
  const ack = useAcknowledgeAlert();
  const { toast } = useToast();
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const items = data?.items ?? [];
  const allSelected = items.length > 0 && selected.size === items.length;

  const toggle = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  };

  const acknowledgeMany = async () => {
    const ids = Array.from(selected);
    await Promise.all(ids.map((id) => ack.mutateAsync({ id })));
    setSelected(new Set());
    toast({ title: "Acknowledged", description: `${ids.length} alert${ids.length > 1 ? "s" : ""}` });
    queryClient.invalidateQueries({ queryKey: getListAlertsQueryKey(params) });
  };

  const acknowledgeOne = async (id: string) => {
    await ack.mutateAsync({ id });
    queryClient.invalidateQueries({ queryKey: getListAlertsQueryKey(params) });
  };

  const csv = useMemo(() => {
    const header = "id,trackingCode,type,severity,status,message,createdAt";
    const rows = items.map((a: Alert) =>
      [a.id, a.trackingCode ?? "", a.type, a.severity, a.status, JSON.stringify(a.message), a.createdAt].join(","),
    );
    return [header, ...rows].join("\n");
  }, [items]);

  const exportCsv = () => {
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `routex-alerts-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Alerts</h1>
          <p className="text-sm text-muted-foreground">Telemetry and risk events across the fleet.</p>
        </div>
        <div className="flex items-center gap-3">
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="w-44" data-testid="filter-status"><SelectValue /></SelectTrigger>
            <SelectContent>
              {STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button variant="outline" onClick={exportCsv} data-testid="button-export">
            <Download className="mr-2 h-4 w-4" /> Export CSV
          </Button>
          <Button disabled={selected.size === 0 || ack.isPending} onClick={acknowledgeMany} data-testid="button-bulk-ack">
            Acknowledge ({selected.size})
          </Button>
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/30 text-xs uppercase tracking-[0.18em] text-muted-foreground">
              <tr>
                <th className="w-10 px-3 py-3">
                  <Checkbox
                    checked={allSelected}
                    onCheckedChange={(v) => setSelected(v ? new Set(items.map((a) => a.id)) : new Set())}
                  />
                </th>
                <th className="px-4 py-3 text-left font-normal">Severity</th>
                <th className="px-4 py-3 text-left font-normal">Type</th>
                <th className="px-4 py-3 text-left font-normal">Message</th>
                <th className="px-4 py-3 text-left font-normal">Tracking</th>
                <th className="px-4 py-3 text-left font-normal">Status</th>
                <th className="px-4 py-3 text-left font-normal">When</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading && (
                <tr><td colSpan={8} className="px-4 py-12 text-center text-sm text-muted-foreground">Loading…</td></tr>
              )}
              {items.map((a) => (
                <tr key={a.id} className="hover-elevate">
                  <td className="px-3 py-3">
                    <Checkbox checked={selected.has(a.id)} onCheckedChange={() => toggle(a.id)} />
                  </td>
                  <td className="px-4 py-3"><Severity s={a.severity} /></td>
                  <td className="px-4 py-3 text-xs uppercase tracking-[0.18em] text-muted-foreground">{a.type.replace("_", " ")}</td>
                  <td className="px-4 py-3">{a.message}</td>
                  <td className="px-4 py-3 font-mono text-xs">{a.trackingCode ?? "—"}</td>
                  <td className="px-4 py-3 capitalize">{a.status}</td>
                  <td className="px-4 py-3 text-xs text-muted-foreground">{new Date(a.createdAt).toLocaleString()}</td>
                  <td className="px-4 py-3 text-right">
                    {a.status === "open" && (
                      <Button size="sm" variant="ghost" onClick={() => acknowledgeOne(a.id)} data-testid={`ack-${a.id}`}>
                        Ack
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
              {data && items.length === 0 && (
                <tr><td colSpan={8} className="px-4 py-12 text-center text-sm text-muted-foreground">All clear.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

function Severity({ s }: { s: string }) {
  const map: Record<string, string> = {
    critical: "bg-destructive/15 text-destructive",
    high: "bg-orange-500/15 text-orange-400",
    medium: "bg-amber-500/15 text-amber-400",
    low: "bg-slate-500/15 text-slate-400",
  };
  return <span className={`rounded-full px-2 py-0.5 text-[11px] capitalize ${map[s] ?? ""}`}>{s}</span>;
}
