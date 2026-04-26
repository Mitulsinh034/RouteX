import { useState } from "react";
import { Link, useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetShipment,
  getGetShipmentQueryKey,
  useCompleteShipment,
  useCancelShipment,
  getListShipmentsQueryKey,
  getFleetLiveQueryKey,
  getGetKpiQueryKey,
} from "@workspace/api-client-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { RiskGauge } from "@/components/RiskGauge";
import { RouteComparisonModal } from "@/components/RouteComparisonModal";
import { MapContainer, TileLayer, Marker, Polyline } from "react-leaflet";
import L from "leaflet";
import { splitPolylineAtPoint, toLatLngArray } from "@/lib/route";
import { useToast } from "@/hooks/use-toast";
import { CheckCircle2, XCircle, MapPin } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Cell,
  ResponsiveContainer,
  Tooltip,
} from "recharts";

function dot(color: string): L.DivIcon {
  return L.divIcon({
    className: "",
    html: `<div style="width:12px;height:12px;border-radius:9999px;background:${color};box-shadow:0 0 0 3px rgba(0,0,0,0.55)"></div>`,
    iconSize: [12, 12],
    iconAnchor: [6, 6],
  });
}

export default function ShipmentDetailPage({ id }: { id: string }) {
  const [, setLocation] = useLocation();
  const qc = useQueryClient();
  const { toast } = useToast();
  const { data, isLoading } = useGetShipment(id, {
    query: { enabled: !!id, queryKey: getGetShipmentQueryKey(id), refetchInterval: 5000 },
  });
  const [showRoutes, setShowRoutes] = useState(false);
  const [confirm, setConfirm] = useState<null | "complete" | "cancel">(null);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: getGetShipmentQueryKey(id) });
    qc.invalidateQueries({ queryKey: getListShipmentsQueryKey() });
    qc.invalidateQueries({ queryKey: getFleetLiveQueryKey() });
    qc.invalidateQueries({ queryKey: getGetKpiQueryKey() });
  };

  const completeMut = useCompleteShipment({
    mutation: {
      onSuccess: () => {
        toast({ title: "Shipment completed", description: "Marked as delivered." });
        invalidate();
      },
      onError: (e: unknown) => toast({ title: "Could not complete", description: String((e as Error)?.message ?? e), variant: "destructive" }),
    },
  });
  const cancelMut = useCancelShipment({
    mutation: {
      onSuccess: () => {
        toast({ title: "Shipment cancelled", description: "Open alerts were acknowledged." });
        invalidate();
      },
      onError: (e: unknown) => toast({ title: "Could not cancel", description: String((e as Error)?.message ?? e), variant: "destructive" }),
    },
  });

  if (isLoading || !data) {
    return <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">Loading shipment…</div>;
  }
  const slaTime = new Date(data.slaIso).getTime();
  const etaTime = new Date(data.etaIso).getTime();
  const slaMinLeft = Math.round((slaTime - Date.now()) / 60000);
  const etaMinLeft = Math.round((etaTime - Date.now()) / 60000);
  const factors = data.risk.topFactors;
  const isClosed = data.status === "delivered" || data.status === "cancelled";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Tracking · {data.status}</p>
          <h1 className="font-mono text-2xl font-semibold">{data.trackingCode}</h1>
          <p className="text-sm text-muted-foreground">
            {data.origin} → {data.destination} · {data.cargoType} · {data.weightKg.toFixed(0)} kg
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" data-testid="button-live-track">
            <Link href={`/track/${data.id}`}>
              <MapPin className="mr-1.5 h-4 w-4" /> Live track
            </Link>
          </Button>
          <Button
            variant="outline"
            onClick={() => setConfirm("complete")}
            disabled={isClosed || completeMut.isPending}
            data-testid="button-complete-shipment"
          >
            <CheckCircle2 className="mr-1.5 h-4 w-4" /> Complete
          </Button>
          <Button
            variant="outline"
            onClick={() => setConfirm("cancel")}
            disabled={isClosed || cancelMut.isPending}
            className="text-destructive hover:text-destructive"
            data-testid="button-cancel-shipment"
          >
            <XCircle className="mr-1.5 h-4 w-4" /> Cancel
          </Button>
          <Button onClick={() => setShowRoutes(true)} disabled={isClosed} data-testid="button-optimize">
            Optimize route
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="p-5">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Risk</p>
          <RiskGauge value={data.risk.delayProbability} label="Delay probability" />
          <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
            <Mini k="Confidence" v={`${(data.risk.confidence * 100).toFixed(0)}%`} />
            <Mini k="Expected delay" v={`${data.risk.expectedDelayMin} min`} />
            <Mini k="ETA in" v={etaMinLeft > 0 ? `${etaMinLeft} min` : "Past"} />
            <Mini k="SLA in" v={slaMinLeft > 0 ? `${slaMinLeft} min` : "Breached"} />
          </div>
        </Card>

        <Card className="overflow-hidden lg:col-span-2">
          <div className="border-b border-border px-5 py-3">
            <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Position</p>
            <p className="text-sm font-medium">Origin · current · destination</p>
          </div>
          <div className="h-[320px]">
            <MapContainer center={[(data.originLat + data.destLat) / 2, (data.originLng + data.destLng) / 2]} zoom={5} style={{ height: "100%", width: "100%", background: "#f1f5f9" }} scrollWheelZoom={false}>
              <TileLayer url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png" attribution="&copy; OSM &copy; CARTO" />
              <Marker position={[data.originLat, data.originLng]} icon={dot("#10b981")} />
              <Marker position={[data.destLat, data.destLng]} icon={dot("#0284c7")} />
              <Marker position={[data.currentLat, data.currentLng]} icon={dot(data.riskScore > 0.6 ? "#ef4444" : "#f59e0b")} />
              {(() => {
                const wps = toLatLngArray(data.waypoints);
                if (wps.length >= 2) {
                  const { completed, remaining } = splitPolylineAtPoint(data.waypoints, data.currentLat, data.currentLng);
                  return (
                    <>
                      <Polyline positions={completed} pathOptions={{ color: "#10b981", weight: 4, opacity: 0.85 }} />
                      <Polyline positions={remaining} pathOptions={{ color: "#94a3b8", weight: 3, dashArray: "6 6", opacity: 0.85 }} />
                    </>
                  );
                }
                return (
                  <>
                    <Polyline positions={[[data.originLat, data.originLng], [data.currentLat, data.currentLng]]} pathOptions={{ color: "#10b981", weight: 3 }} />
                    <Polyline positions={[[data.currentLat, data.currentLng], [data.destLat, data.destLng]]} pathOptions={{ color: "#94a3b8", weight: 2, dashArray: "4 6" }} />
                  </>
                );
              })()}
            </MapContainer>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Why this risk?</p>
          <p className="text-sm font-medium">Top contributing factors</p>
          <div className="mt-4 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={factors} layout="vertical" margin={{ left: 24 }}>
                <XAxis type="number" hide domain={[0, "dataMax"]} />
                <YAxis dataKey="name" type="category" width={140} stroke="#94a3b8" fontSize={11} />
                <Tooltip cursor={{ fill: "rgba(255,255,255,0.04)" }} contentStyle={{ background: "#0f172a", border: "1px solid #1f2937" }} />
                <Bar dataKey="impact" radius={4}>
                  {factors.map((f, i) => (
                    <Cell key={i} fill={f.impact > 1 ? "#f87171" : f.impact > 0.5 ? "#fbbf24" : "#34d399"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Timeline</p>
          <p className="text-sm font-medium">Lifecycle events</p>
          <ol className="mt-4 space-y-4">
            {data.timeline.map((e, i) => (
              <li key={i} className="flex gap-3">
                <div className="mt-1 flex h-2 w-2 shrink-0 rounded-full bg-primary" />
                <div className="flex-1">
                  <p className="text-sm font-medium capitalize">{e.label}</p>
                  <p className="text-xs text-muted-foreground">{e.detail}</p>
                  <p className="text-[10px] text-muted-foreground">{new Date(e.timestamp).toLocaleString()}</p>
                </div>
              </li>
            ))}
          </ol>
        </Card>
      </div>

      <RouteComparisonModal shipmentId={data.id} open={showRoutes} onClose={() => setShowRoutes(false)} />

      <AlertDialog open={confirm !== null} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirm === "complete" ? "Complete this shipment?" : "Cancel this shipment?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirm === "complete"
                ? "Marks the shipment as delivered and stops live tracking. This cannot be undone."
                : "Cancels the shipment and acknowledges all open alerts. This cannot be undone."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-confirm-no">Keep open</AlertDialogCancel>
            <AlertDialogAction
              data-testid="button-confirm-yes"
              onClick={() => {
                if (confirm === "complete") completeMut.mutate({ id });
                if (confirm === "cancel") cancelMut.mutate({ id });
                setConfirm(null);
                setLocation("/shipments");
              }}
            >
              {confirm === "complete" ? "Complete" : "Cancel shipment"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function Mini({ k, v }: { k: string; v: string }) {
  return (
    <div className="rounded-md border border-border/60 px-3 py-2">
      <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">{k}</p>
      <p className="mt-0.5 text-sm font-medium tabular-nums">{v}</p>
    </div>
  );
}
