import { useEffect, useRef, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import L from "leaflet";
import { Button } from "@/components/ui/button";
import type { LiveTruck } from "@workspace/api-client-react";

function truckIcon(risk: number): L.DivIcon {
  const color = risk < 0.3 ? "#34d399" : risk < 0.6 ? "#fbbf24" : "#f87171";
  return L.divIcon({
    className: "",
    html: `<div style="position:relative;display:flex;align-items:center;justify-content:center;width:28px;height:28px"><div style="position:absolute;inset:0;border-radius:9999px;background:${color};opacity:0.25;animation:pulse 2s ease-out infinite"></div><div style="position:relative;width:14px;height:14px;border-radius:9999px;background:${color};box-shadow:0 0 0 3px rgba(0,0,0,0.55)"></div></div>`,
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

export function FleetMap({
  trucks,
  onOptimize,
}: {
  trucks: LiveTruck[];
  onOptimize?: (shipmentId: string) => void;
}) {
  const [center] = useState<[number, number]>([21.5, 78.5]);
  return (
    <div className="h-[460px] overflow-hidden rounded-lg border border-border">
      <MapContainer
        center={center}
        zoom={5}
        style={{ height: "100%", width: "100%", background: "#0b1220" }}
        scrollWheelZoom={false}
      >
        <TileLayer
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
          attribution='&copy; OpenStreetMap &copy; CARTO'
        />
        <FitBounds trucks={trucks} />
        {trucks.map((t) => (
          <Marker key={t.id} position={[t.lat, t.lng]} icon={truckIcon(t.riskScore)}>
            <Popup>
              <div className="space-y-2 text-foreground">
                <div className="font-mono text-xs font-semibold">{t.trackingCode}</div>
                <div className="text-xs">Risk {(t.riskScore * 100).toFixed(0)}%</div>
                <div className="text-xs">Speed {t.speedKph.toFixed(0)} kph</div>
                <div className="text-xs">Progress {(t.progress * 100).toFixed(0)}%</div>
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
