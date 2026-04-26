import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { MapContainer, TileLayer, Marker, Polyline, useMap } from "react-leaflet";
import L from "leaflet";
import { splitPolylineAtPoint, toLatLngArray } from "@/lib/route";
import {
  useGetShipment,
  getGetShipmentQueryKey,
  useGetShipmentTraffic,
  getGetShipmentTrafficQueryKey,
} from "@workspace/api-client-react";
import type { ShipmentDetail, TrafficSnapshot } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft,
  Crosshair,
  Cloud,
  CloudRain,
  CloudLightning,
  Sun,
  CloudSun,
  Gauge,
  Compass,
  Clock,
  ShieldAlert,
  Activity,
} from "lucide-react";

function truckIconRotated(heading: number, color: string): L.DivIcon {
  return L.divIcon({
    className: "",
    html: `<div style="position:relative;width:36px;height:36px;display:flex;align-items:center;justify-content:center"><div style="position:absolute;inset:0;border-radius:9999px;background:${color};opacity:0.18;animation:pulse 2s ease-out infinite"></div><div style="position:relative;width:26px;height:26px;border-radius:9999px;background:#fff;box-shadow:0 2px 8px rgba(0,0,0,0.25);display:flex;align-items:center;justify-content:center;transform:rotate(${heading}deg)"><svg viewBox="0 0 24 24" width="16" height="16" fill="${color}"><path d="M12 2 L18 18 L12 14 L6 18 Z"/></svg></div></div>`,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
  });
}

function pinIcon(color: string, label: string): L.DivIcon {
  return L.divIcon({
    className: "",
    html: `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%)"><div style="background:${color};color:#fff;border-radius:6px;padding:3px 8px;font-size:10px;font-weight:600;box-shadow:0 2px 6px rgba(0,0,0,0.25);white-space:nowrap">${label}</div><div style="width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-top:6px solid ${color}"></div></div>`,
    iconSize: [1, 1],
  });
}

function MapController({
  lat,
  lng,
  autoFollow,
  onUserMove,
}: {
  lat: number;
  lng: number;
  autoFollow: boolean;
  onUserMove: () => void;
}) {
  const map = useMap();
  const fitted = useRef(false);

  useEffect(() => {
    const t = setTimeout(() => map.invalidateSize(), 150);
    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(map.getContainer());
    return () => {
      clearTimeout(t);
      ro.disconnect();
    };
  }, [map]);

  useEffect(() => {
    if (!fitted.current) {
      map.setView([lat, lng], 11);
      fitted.current = true;
      return;
    }
    if (autoFollow) {
      const center = map.getCenter();
      const dist = center.distanceTo(L.latLng(lat, lng));
      if (dist > 300) map.flyTo([lat, lng], map.getZoom(), { duration: 0.6 });
    }
  }, [lat, lng, autoFollow, map]);

  useEffect(() => {
    const handler = () => onUserMove();
    map.on("dragstart", handler);
    return () => {
      map.off("dragstart", handler);
    };
  }, [map, onUserMove]);

  return null;
}

function WeatherIcon({ icon, className = "h-4 w-4" }: { icon: string; className?: string }) {
  if (icon === "sun") return <Sun className={className} />;
  if (icon === "cloud-sun") return <CloudSun className={className} />;
  if (icon === "cloud-rain") return <CloudRain className={className} />;
  if (icon === "cloud-pour") return <CloudRain className={className} />;
  if (icon === "cloud-lightning") return <CloudLightning className={className} />;
  return <Cloud className={className} />;
}

export default function TrackShipmentPage({ id }: { id: string }) {
  const [, setLocation] = useLocation();
  const { data } = useGetShipment(id, {
    query: { queryKey: getGetShipmentQueryKey(id), refetchInterval: 3000, enabled: !!id },
  });
  const { data: traffic } = useGetShipmentTraffic(id, {
    query: { queryKey: getGetShipmentTrafficQueryKey(id), refetchInterval: 30000, enabled: !!id },
  });
  const [autoFollow, setAutoFollow] = useState(true);
  const [showTraffic, setShowTraffic] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const mapRef = useRef<L.Map | null>(null);

  if (!data) {
    return (
      <div className="flex h-[60vh] items-center justify-center text-sm text-muted-foreground">
        Loading shipment…
      </div>
    );
  }

  const color = data.riskScore < 0.3 ? "#10b981" : data.riskScore < 0.6 ? "#f59e0b" : "#ef4444";
  const recenter = () => {
    setAutoFollow(true);
    mapRef.current?.flyTo([data.currentLat, data.currentLng], 13, { animate: true });
  };

  return (
    <div className="-mx-6 -my-6 flex h-[calc(100vh-3.5rem)] flex-col overflow-hidden md:flex-row">
      <div className="relative flex-1">
        <MapContainer
          center={[data.currentLat, data.currentLng]}
          zoom={11}
          className="h-full w-full"
          style={{ background: "#f1f5f9" }}
          scrollWheelZoom
          ref={(m) => {
            mapRef.current = m;
          }}
        >
          <TileLayer
            url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
            attribution="&copy; OSM &copy; CARTO"
          />
          {showTraffic && (
            <TileLayer
              url="https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png"
              opacity={0.5}
              attribution="Traffic overlay (HOT)"
            />
          )}
          <MapController
            lat={data.currentLat}
            lng={data.currentLng}
            autoFollow={autoFollow}
            onUserMove={() => setAutoFollow(false)}
          />

          {(() => {
            const wps = toLatLngArray(data.waypoints);
            if (wps.length >= 2) {
              const { completed, remaining } = splitPolylineAtPoint(data.waypoints, data.currentLat, data.currentLng);
              return (
                <>
                  <Polyline positions={completed} pathOptions={{ color: "#94a3b8", weight: 5, opacity: 0.85 }} />
                  <Polyline positions={remaining} pathOptions={{ color: "#0284c7", weight: 4, dashArray: "8 6", opacity: 0.85 }} />
                </>
              );
            }
            return (
              <>
                <Polyline
                  positions={[[data.originLat, data.originLng], [data.currentLat, data.currentLng]]}
                  pathOptions={{ color: "#94a3b8", weight: 5, opacity: 0.85 }}
                />
                <Polyline
                  positions={[[data.currentLat, data.currentLng], [data.destLat, data.destLng]]}
                  pathOptions={{ color: "#0284c7", weight: 4, dashArray: "8 6", opacity: 0.85 }}
                />
              </>
            );
          })()}

          <Marker position={[data.originLat, data.originLng]} icon={pinIcon("#10b981", `Origin · ${data.origin}`)} />
          <Marker position={[data.destLat, data.destLng]} icon={pinIcon("#0284c7", `Destination · ${data.destination}`)} />
          <Marker
            position={[data.currentLat, data.currentLng]}
            icon={truckIconRotated(traffic?.heading ?? 0, color)}
          />
        </MapContainer>

        <div className="pointer-events-none absolute inset-x-0 top-0 z-[400] flex items-start justify-between gap-2 p-3 md:p-4">
          <Button
            asChild
            variant="outline"
            size="sm"
            className="pointer-events-auto bg-card/95 backdrop-blur"
            data-testid="button-back-tracking"
          >
            <Link href={`/shipments/${data.id}`}>
              <ArrowLeft className="mr-1.5 h-3.5 w-3.5" /> Back
            </Link>
          </Button>
          <div className="pointer-events-auto flex flex-col items-end gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowTraffic((s) => !s)}
              className="bg-card/95 backdrop-blur"
              data-testid="button-toggle-traffic"
            >
              {showTraffic ? "Hide Traffic" : "Show Traffic"}
            </Button>
            <Button
              variant={autoFollow ? "default" : "outline"}
              size="sm"
              onClick={() => setAutoFollow((s) => !s)}
              className="bg-card/95 backdrop-blur"
              data-testid="button-autofollow"
            >
              <Activity className="mr-1.5 h-3.5 w-3.5" /> Auto-follow {autoFollow ? "on" : "off"}
            </Button>
            <Button
              size="icon"
              onClick={recenter}
              className="h-12 w-12 rounded-full shadow-lg"
              data-testid="button-recenter"
            >
              <Crosshair className="h-5 w-5" />
            </Button>
          </div>
        </div>

        <button
          type="button"
          className="absolute inset-x-0 bottom-0 z-[400] flex items-center justify-between border-t border-border bg-card/95 px-4 py-3 text-left backdrop-blur md:hidden"
          onClick={() => setDrawerOpen((d) => !d)}
          data-testid="button-toggle-drawer"
        >
          <div>
            <p className="font-mono text-xs font-semibold">{data.trackingCode}</p>
            <p className="text-xs text-muted-foreground">
              {(traffic?.speedKph ?? data.riskScore * 0).toFixed(0)} kph · ETA{" "}
              {Math.max(0, Math.round((new Date(data.etaIso).getTime() - Date.now()) / 60000))}m · risk{" "}
              {(data.riskScore * 100).toFixed(0)}%
            </p>
          </div>
          <span className="text-xs text-muted-foreground">{drawerOpen ? "Hide" : "Details"}</span>
        </button>
        {drawerOpen && (
          <div className="absolute inset-x-0 bottom-[60px] z-[399] max-h-[60vh] overflow-y-auto border-t border-border bg-card/98 p-4 backdrop-blur md:hidden">
            <InfoPanel data={data} traffic={traffic ?? null} onClose={() => setDrawerOpen(false)} />
          </div>
        )}
      </div>

      <aside className="hidden w-96 shrink-0 border-l border-border bg-card md:flex md:flex-col">
        <InfoPanel data={data} traffic={traffic ?? null} onBack={() => setLocation(`/shipments/${id}`)} />
      </aside>
    </div>
  );
}

function InfoPanel({
  data,
  traffic,
  onClose,
  onBack,
}: {
  data: ShipmentDetail;
  traffic: TrafficSnapshot | null;
  onClose?: () => void;
  onBack?: () => void;
}) {
  const etaMin = Math.max(0, Math.round((new Date(data.etaIso).getTime() - Date.now()) / 60000));
  const slaMin = Math.round((new Date(data.slaIso).getTime() - Date.now()) / 60000);
  const ti = traffic?.trafficIndex ?? 0;
  const trafficLabel = ti < 0.35 ? "Free flow" : ti < 0.6 ? "Moderate" : ti < 0.8 ? "Heavy" : "Severe";
  const trafficColor = ti < 0.35 ? "text-emerald-600" : ti < 0.6 ? "text-amber-600" : "text-destructive";
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-start justify-between border-b border-border px-5 py-4">
        <div>
          <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Live tracking</p>
          <p className="font-mono text-base font-semibold">{data.trackingCode}</p>
          <p className="text-xs text-muted-foreground">
            {data.origin} → {data.destination}
          </p>
        </div>
        {onClose && (
          <Button size="sm" variant="ghost" onClick={onClose}>
            Close
          </Button>
        )}
        {onBack && (
          <Button size="sm" variant="ghost" onClick={onBack}>
            Detail →
          </Button>
        )}
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
        <div className="grid grid-cols-2 gap-3">
          <Stat icon={<Gauge className="h-3.5 w-3.5" />} k="Speed" v={`${(traffic?.speedKph ?? 0).toFixed(0)} kph`} />
          <Stat icon={<Compass className="h-3.5 w-3.5" />} k="Heading" v={`${Math.round(traffic?.heading ?? 0)}°`} />
          <Stat icon={<Clock className="h-3.5 w-3.5" />} k="ETA" v={etaMin > 0 ? `${etaMin} min` : "Past"} />
          <Stat
            icon={<ShieldAlert className="h-3.5 w-3.5" />}
            k="SLA"
            v={slaMin > 0 ? `${slaMin} min` : "Breached"}
            accent={slaMin <= 0 ? "text-destructive" : slaMin < 60 ? "text-amber-600" : ""}
          />
        </div>

        <div className="rounded-lg border border-border p-4">
          <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Risk score</p>
          <div className="mt-2 flex items-center justify-between">
            <p className="text-2xl font-semibold tabular-nums">{(data.riskScore * 100).toFixed(0)}%</p>
            <span className={`text-xs ${data.riskScore > 0.6 ? "text-destructive" : data.riskScore > 0.4 ? "text-amber-600" : "text-emerald-600"}`}>
              {data.riskScore > 0.6 ? "High" : data.riskScore > 0.4 ? "Moderate" : "Low"}
            </span>
          </div>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className={`h-full rounded-full ${data.riskScore > 0.6 ? "bg-destructive" : data.riskScore > 0.4 ? "bg-amber-500" : "bg-emerald-500"}`}
              style={{ width: `${Math.min(100, data.riskScore * 100)}%` }}
            />
          </div>
        </div>

        <div className="rounded-lg border border-border p-4">
          <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Conditions</p>
          <div className="mt-3 space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-muted-foreground">
                <WeatherIcon icon={traffic?.weatherIcon ?? "cloud"} /> Weather
              </span>
              <span>{traffic?.weatherDescription ?? "—"}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Traffic index</span>
              <span className={trafficColor}>{trafficLabel} · {(ti * 100).toFixed(0)}%</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Last GPS ping</span>
              <span className="tabular-nums">{traffic ? new Date(traffic.lastPingAt).toLocaleTimeString() : "—"}</span>
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-border p-4">
          <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Progress</p>
          <p className="mt-1 text-sm font-medium">{(data.progress * 100).toFixed(0)}% complete</p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary" style={{ width: `${data.progress * 100}%` }} />
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            {data.cargoType} · {data.weightKg.toFixed(0)} kg · {data.priority}
          </p>
        </div>
      </div>
    </div>
  );
}

function Stat({
  icon,
  k,
  v,
  accent,
}: {
  icon: React.ReactNode;
  k: string;
  v: string;
  accent?: string;
}) {
  return (
    <div className="rounded-lg border border-border p-3">
      <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
        {icon}
        {k}
      </div>
      <p className={`mt-1 text-base font-semibold tabular-nums ${accent ?? ""}`}>{v}</p>
    </div>
  );
}
