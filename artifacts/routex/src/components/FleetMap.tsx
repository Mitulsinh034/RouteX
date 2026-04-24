import { useEffect, useRef, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import type { LiveTruck } from "@workspace/api-client-react";

function truckIcon(risk: number): L.DivIcon {
  const color = risk < 0.3 ? "#10b981" : risk < 0.6 ? "#f59e0b" : "#ef4444";
  return L.divIcon({
    className: "",
    html: `<div style="position:relative;display:flex;align-items:center;justify-content:center;width:28px;height:28px"><div style="position:absolute;inset:0;border-radius:9999px;background:${color};opacity:0.22;animation:pulse 2s ease-out infinite"></div><div style="position:relative;width:14px;height:14px;border-radius:9999px;background:${color};box-shadow:0 0 0 3px rgba(255,255,255,0.95)"></div></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

function FitBounds({ trucks }: { trucks: LiveTruck[] }) {
  const map = useMap();
  const fittedRef = useRef(false);
  useEffect(() => {
    if (fittedRef.current || trucks.length === 0) return;
    const bounds = L.latLngBounds(trucks.map((t) => [t.lat, t.lng] as [number, number]));
    map.fitBounds(bounds, { padding: [40, 40] });
    fittedRef.current = true;
  }, [trucks, map]);
  return null;
}

function InvalidateOnResize() {
  const map = useMap();
  useEffect(() => {
    const t = setTimeout(() => map.invalidateSize(), 150);
    const container = map.getContainer();
    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(container);
    return () => {
      clearTimeout(t);
      ro.disconnect();
    };
  }, [map]);
  return null;
}

export function FleetMap({
  trucks,
  onOptimize,
}: {
  trucks: LiveTruck[];
  onOptimize?: (shipmentId: string) => void;
}) {
  const [center] = useState<[number, number]>([21.5, 78.5]);
  return (
    <div className="relative h-[45vh] min-h-[280px] overflow-hidden rounded-lg border border-border md:h-[460px]">
      <MapContainer
        center={center}
        zoom={5}
        className="h-full w-full"
        style={{ background: "#f1f5f9" }}
        scrollWheelZoom={false}
      >
        <TileLayer
          url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
          attribution='&copy; OpenStreetMap &copy; CARTO'
        />
        <FitBounds trucks={trucks} />
        <InvalidateOnResize />
        {trucks.map((t) => (
          <Marker key={t.id} position={[t.lat, t.lng]} icon={truckIcon(t.riskScore)}>
            <Popup>
              <div className="space-y-2">
                <div className="font-mono text-xs font-semibold">{t.trackingCode}</div>
                <div className="text-xs">Risk {(t.riskScore * 100).toFixed(0)}%</div>
                <div className="text-xs">Speed {t.speedKph.toFixed(0)} kph</div>
                <div className="text-xs">Progress {(t.progress * 100).toFixed(0)}%</div>
                <Link href={`/track/${t.id}`}>
                  <Button size="sm" variant="outline" className="w-full" data-testid={`button-track-${t.trackingCode}`}>
                    Live track
                  </Button>
                </Link>
                {onOptimize && (
                  <Button
                    size="sm"
                    className="w-full"
                    onClick={() => onOptimize(t.id)}
                    data-testid={`button-optimize-${t.trackingCode}`}
                  >
                    Optimize Route
                  </Button>
                )}
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
