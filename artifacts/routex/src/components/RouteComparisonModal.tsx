import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  useOptimizeRoutes,
  useDecideRoute,
  type RouteOption,
} from "@workspace/api-client-react";
import { Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export function RouteComparisonModal({
  shipmentId,
  open,
  onClose,
}: {
  shipmentId: string | null;
  open: boolean;
  onClose: () => void;
}) {
  const [routes, setRoutes] = useState<RouteOption[] | null>(null);
  const optimize = useOptimizeRoutes();
  const decide = useDecideRoute();
  const { toast } = useToast();

  useEffect(() => {
    if (!open || !shipmentId) {
      setRoutes(null);
      return;
    }
    optimize.mutate(
      { data: { shipmentId } },
      { onSuccess: (resp) => setRoutes(resp.routes) },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, shipmentId]);

  const choose = (r: RouteOption) => {
    if (!shipmentId) return;
    decide.mutate(
      { id: r.id, data: { shipmentId, reason: r.label } },
      {
        onSuccess: () => {
          toast({ title: "Route confirmed", description: `${r.label} dispatched.` });
          onClose();
        },
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-5xl">
        <DialogHeader>
          <DialogTitle>Route options</DialogTitle>
          <DialogDescription>Three AI-ranked routes with full cost breakdown.</DialogDescription>
        </DialogHeader>
        {!routes ? (
          <div className="flex h-48 items-center justify-center">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-3">
            {routes.map((r, idx) => (
              <div
                key={r.id}
                className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4"
                data-testid={`route-card-${r.id}`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                    Option {idx + 1}
                  </span>
                  {idx === 0 && (
                    <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-medium text-emerald-400">
                      Best
                    </span>
                  )}
                </div>
                <h3 className="text-lg font-semibold">{r.label}</h3>
                <p className="text-xs text-muted-foreground">{r.recommendation}</p>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <Stat label="Distance" value={`${r.distanceKm.toFixed(0)} km`} />
                  <Stat label="ETA" value={`${Math.floor(r.estimatedTimeMin / 60)}h ${r.estimatedTimeMin % 60}m`} />
                  <Stat label="Risk" value={`${(r.riskScore * 100).toFixed(0)}%`} />
                  <Stat label="Total" value={`₹${r.cost.total.toLocaleString()}`} />
                </div>
                <div className="space-y-1 rounded-md bg-muted/40 p-3 text-xs">
                  <Row label="Fuel" value={`₹${r.cost.fuel.toLocaleString()}`} />
                  <Row label="Driver" value={`₹${r.cost.driver.toLocaleString()}`} />
                  <Row label="Toll" value={`₹${r.cost.toll.toLocaleString()}`} />
                  <Row label="SLA penalty" value={`₹${r.cost.slaPenalty.toLocaleString()}`} />
                </div>
                <Button
                  className="mt-auto"
                  onClick={() => choose(r)}
                  disabled={decide.isPending}
                  data-testid={`button-choose-${r.id}`}
                >
                  Choose this route
                </Button>
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-border/50 px-2 py-1.5">
      <p className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</p>
      <p className="text-sm font-medium tabular-nums">{value}</p>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}
