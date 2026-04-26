import { useEffect, useRef, useState } from "react";
import { MapContainer, TileLayer, Marker, Polyline, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import {
  useFleetLive,
  getFleetLiveQueryKey,
  useOptimizeRoutes,
  useDecideRoute,
  type LiveTruck,
  type RouteOption,
} from "@workspace/api-client-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { X, Navigation, Loader2 } from "lucide-react";

function truckIcon(risk: number, selected = false): L.DivIcon {
  const color = risk < 0.3 ? "#10b981" : risk < 0.6 ? "#f59e0b" : "#ef4444";
  const ring = selected ? `box-shadow:0 0 0 4px ${color}55, 0 0 0 6px #fff;` : "box-shadow:0 0 0 3px rgba(255,255,255,0.95);";
  return L.divIcon({
    className: "",
    html: `<div style="position:relative;display:flex;align-items:center;justify-content:center;width:30px;height:30px"><div style="position:absolute;inset:0;border-radius:9999px;background:${color};opacity:0.20;animation:pulse 2s ease-out infinite"></div><div style="position:relative;width:16px;height:16px;border-radius:9999px;background:${color};${ring}"></div></div>`,
    iconSize: [30, 30],
    iconAnchor: [15, 15],
  });
}

function pinIcon(color: string, label: string): L.DivIcon {
  return L.divIcon({
    className: "",
    html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%)"><div style="background:${color};color:#fff;border-radius:6px;padding:3px 8px;font-size:10px;font-weight:600;box-shadow:0 2px 6px rgba(0,0,0,0.25);white-space:nowrap">${label}</div><div style="width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-top:6px solid ${color}"></div></div>`,
    iconSize: [1, 1],
  });
}

function FitToTruck({ truck }: { truck: LiveTruck | null }) {
  const map = useMap();
  useEffect(() => {
    if (truck) map.flyTo([truck.lat, truck.lng], 7, { duration: 0.8 });
  }, [truck?.id, map]); // eslint-disable-line
  return null;
}

function FitInitial({ trucks }: { trucks: LiveTruck[] }) {
  const map = useMap();
  const fitted = useRef(false);
  useEffect(() => {
    if (fitted.current || trucks.length === 0) return;
    map.fitBounds(L.latLngBounds(trucks.map((t) => [t.lat, t.lng] as [number, number])), { padding: [60, 60] });
    fitted.current = true;
  }, [trucks, map]);
  return null;
}

export default function TrackingPage() {
  const { data: fleet } = useFleetLive({ query: { queryKey: getFleetLiveQueryKey(), refetchInterval: 3000 } });
  const trucks = fleet?.trucks ?? [];
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [routes, setRoutes] = useState<RouteOption[] | null>(null);
  const optimize = useOptimizeRoutes();
  const decide = useDecideRoute();
  const { toast } = useToast();

  const selected = trucks.find((t) => t.id === selectedId) ?? null;
  const bestId = routes?.[0]?.id;

  useEffect(() => {
    if (!selectedId) {
      setRoutes(null);
      return;
    }
    setRoutes(null);
    optimize.mutate(
      { data: { shipmentId: selectedId } },
      { onSuccess: (r) => setRoutes(r.routes) },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  const dispatch = (r: RouteOption) => {
    if (!selected) return;
    decide.mutate(
      { id: r.id, data: { shipmentId: selected.id, reason: r.label } },
      {
        onSuccess: () => {
          toast({ title: "Route dispatched", description: `${r.label} sent to ${selected.trackingCode}` });
        },
      },
    );
  };

  return (
    <div className="-mx-6 -my-6 flex h-[calc(100vh-3.5rem)] overflow-hidden">
      <div className="relative flex-1">
        <MapContainer
          center={[21.5, 78.5]}
          zoom={5}
          style={{ height: "100%", width: "100%" }}
          scrollWheelZoom
        >
          <TileLayer
            url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
            attribution="&copy; OpenStreetMap &copy; CARTO"
          />
          <FitInitial trucks={trucks} />
          <FitToTruck truck={selected} />

          {trucks.map((t) => (
            <Marker
              key={t.id}
              position={[t.lat, t.lng]}
              icon={truckIcon(t.riskScore, t.id === selectedId)}
              eventHandlers={{ click: () => setSelectedId(t.id) }}
            >
              <Popup>
                <div className="space-y-1">
                  <div className="font-mono text-xs font-semibold">{t.trackingCode}</div>
                  <div className="text-xs">Risk {(t.riskScore * 100).toFixed(0)}% · {t.speedKph.toFixed(0)} kph</div>
                  <div className="text-xs">Progress {(t.progress * 100).toFixed(0)}%</div>
                </div>
              </Popup>
            </Marker>
          ))}

          {routes && routes.map((r) => {
            const isBest = r.id === bestId;
            const positions = (r.polyline && r.polyline.length >= 2
              ? r.polyline
              : r.waypoints.map((w) => [w.lat, w.lng])) as [number, number][];
            const color = isBest ? "#10b981" : r.riskScore > 0.6 ? "#ef4444" : "#94a3b8";
            return (
              <Polyline
                key={r.id}
                positions={positions}
                pathOptions={{
                  color,
                  weight: isBest ? 6 : 3,
                  opacity: isBest ? 0.95 : 0.55,
                  dashArray: isBest ? undefined : "8 6",
                }}
              />
            );
          })}

          {routes && routes[0] && (
            <>
              <Marker
                position={[routes[0].waypoints[0]!.lat, routes[0].waypoints[0]!.lng]}
                icon={pinIcon("#10b981", "Origin")}
              />
              <Marker
                position={[
                  routes[0].waypoints[routes[0].waypoints.length - 1]!.lat,
                  routes[0].waypoints[routes[0].waypoints.length - 1]!.lng,
                ]}
                icon={pinIcon("#0284c7", "Destination")}
              />
            </>
          )}
        </MapContainer>

        <div className="pointer-events-none absolute left-4 top-4 flex flex-wrap items-center gap-2">
          <div className="pointer-events-auto rounded-md border border-border bg-card/95 px-3 py-2 backdrop-blur">
            <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Live tracking</p>
            <p className="text-sm font-semibold">{trucks.length} trucks · updated {fleet ? new Date(fleet.timestamp).toLocaleTimeString() : "—"}</p>
          </div>
          <div className="pointer-events-auto flex items-center gap-3 rounded-md border border-border bg-card/95 px-3 py-2 text-xs backdrop-blur">
            <Legend color="#10b981" label="Best route" solid />
            <Legend color="#94a3b8" label="Alternate" />
            <Legend color="#ef4444" label="High risk" />
          </div>
        </div>

        {!selected && (
          <div className="pointer-events-none absolute bottom-6 left-1/2 -translate-x-1/2 rounded-full border border-border bg-card/95 px-4 py-2 text-xs text-muted-foreground backdrop-blur">
            <Navigation className="mr-2 inline h-3 w-3" /> Click any truck to see its 3 ranked routes
          </div>
        )}
      </div>

      {selected && (
        <aside className="flex w-96 shrink-0 flex-col border-l border-border bg-card">
          <div className="flex items-start justify-between border-b border-border px-5 py-4">
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Selected truck</p>
              <p className="font-mono text-base font-semibold">{selected.trackingCode}</p>
              <p className="text-xs text-muted-foreground">
                Risk {(selected.riskScore * 100).toFixed(0)}% · {selected.speedKph.toFixed(0)} kph · {(selected.progress * 100).toFixed(0)}% complete
              </p>
            </div>
            <Button size="icon" variant="ghost" onClick={() => setSelectedId(null)} data-testid="button-close-tracking">
              <X className="h-4 w-4" />
            </Button>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-4">
            {!routes ? (
              <div className="flex h-40 items-center justify-center">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">3 AI-ranked routes</p>
                {routes.map((r, idx) => {
                  const best = r.id === bestId;
                  return (
                    <Card
                      key={r.id}
                      className={`relative p-4 ${best ? "border-emerald-400 ring-1 ring-emerald-400/40" : ""}`}
                      data-testid={`route-${r.id}`}
                    >
                      {best && (
                        <span className="absolute -top-2 left-3 rounded-full bg-emerald-500 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">
                          Best route
                        </span>
                      )}
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Option {idx + 1}</p>
                          <h3 className="mt-1 text-sm font-semibold">{r.label}</h3>
                        </div>
                        <p className="text-right text-sm font-semibold tabular-nums">₹{r.cost.total.toLocaleString()}</p>
                      </div>
                      <p className="mt-2 text-xs text-muted-foreground">{r.recommendation}</p>
                      <div className="mt-3 grid grid-cols-3 gap-2 text-[11px]">
                        <Mini k="Distance" v={`${r.distanceKm.toFixed(0)} km`} />
                        <Mini k="ETA" v={`${Math.floor(r.estimatedTimeMin / 60)}h ${r.estimatedTimeMin % 60}m`} />
                        <Mini k="Risk" v={`${(r.riskScore * 100).toFixed(0)}%`} accent={r.riskScore > 0.6 ? "text-destructive" : r.riskScore > 0.4 ? "text-amber-600" : "text-emerald-600"} />
                      </div>
                      <Button
                        size="sm"
                        variant={best ? "default" : "outline"}
                        className="mt-3 w-full"
                        onClick={() => dispatch(r)}
                        disabled={decide.isPending}
                        data-testid={`dispatch-${r.id}`}
                      >
                        Dispatch this route
                      </Button>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        </aside>
      )}
    </div>
  );
}

function Legend({ color, label, solid = false }: { color: string; label: string; solid?: boolean }) {
  return (
    <span className="flex items-center gap-1.5">
      <span
        className="inline-block h-1 w-6 rounded-full"
        style={solid ? { background: color } : { background: `repeating-linear-gradient(to right, ${color} 0 4px, transparent 4px 8px)` }}
      />
      {label}
    </span>
  );
}

function Mini({ k, v, accent }: { k: string; v: string; accent?: string }) {
  return (
    <div className="rounded-md border border-border/60 px-2 py-1.5">
      <p className="text-[9px] uppercase tracking-[0.18em] text-muted-foreground">{k}</p>
      <p className={`mt-0.5 text-xs font-medium tabular-nums ${accent ?? ""}`}>{v}</p>
    </div>
  );
}
