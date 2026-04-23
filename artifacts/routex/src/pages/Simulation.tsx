import { useState } from "react";
import { useRunSimulation, type SimulationResult } from "@workspace/api-client-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MapContainer, TileLayer, CircleMarker } from "react-leaflet";

const CORRIDORS = [
  "Mumbai → Pune Expressway",
  "Delhi → Jaipur NH48",
  "Bengaluru → Chennai NH44",
  "Hyderabad → Bengaluru NH44",
  "Mumbai → Surat NH48",
];

export default function SimulationPage() {
  const [rain, setRain] = useState(0.3);
  const [traffic, setTraffic] = useState(0.5);
  const [storm, setStorm] = useState(0.1);
  const [closure, setClosure] = useState(0.05);
  const [corridor, setCorridor] = useState(CORRIDORS[0]);
  const [result, setResult] = useState<SimulationResult | null>(null);
  const run = useRunSimulation();

  const submit = () => {
    run.mutate(
      {
        data: {
          rainIntensity: rain,
          trafficLevel: traffic,
          stormProbability: storm,
          roadClosureProbability: closure,
          affectedCorridor: corridor,
        },
      },
      { onSuccess: (r) => setResult(r) },
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Disruption simulation</h1>
        <p className="text-sm text-muted-foreground">Model weather, traffic, and closure events to project fleet impact.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-1">
          <div className="space-y-5">
            <SliderRow label="Rain intensity" value={rain} onChange={setRain} />
            <SliderRow label="Traffic level" value={traffic} onChange={setTraffic} />
            <SliderRow label="Storm probability" value={storm} onChange={setStorm} />
            <SliderRow label="Road closure probability" value={closure} onChange={setClosure} />
            <div className="space-y-2">
              <Label>Affected corridor</Label>
              <Select value={corridor} onValueChange={setCorridor}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CORRIDORS.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <Button className="w-full" onClick={submit} disabled={run.isPending} data-testid="button-run-sim">
              {run.isPending ? "Simulating…" : "Run simulation"}
            </Button>
          </div>
        </Card>

        <Card className="p-5 lg:col-span-2">
          {!result ? (
            <div className="flex h-80 flex-col items-center justify-center gap-3 text-sm text-muted-foreground">
              <p>Adjust the parameters and run a simulation.</p>
              <p className="text-xs">Results will project cost, affected shipments, and a reroute suggestion.</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <Stat label="Baseline cost" value={`₹${result.baselineCost.toLocaleString()}`} />
                <Stat label="Projected cost" value={`₹${result.costProjection.toLocaleString()}`} />
                <Stat label="Affected" value={result.affectedShipments.toString()} />
                <Stat label="Avg delay" value={`${result.avgDelayMin} min`} />
              </div>
              <div className="rounded-md border border-primary/30 bg-primary/5 p-3 text-sm">
                <p className="text-xs uppercase tracking-[0.2em] text-primary">Recommendation</p>
                <p className="mt-1 text-foreground">{result.reallocationSuggestion}</p>
              </div>
              <div className="h-72 overflow-hidden rounded-md border border-border">
                <MapContainer center={[21.5, 78.5]} zoom={5} style={{ height: "100%", width: "100%", background: "#0b1220" }} scrollWheelZoom={false}>
                  <TileLayer url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png" attribution="&copy; OSM &copy; CARTO" />
                  {result.delayHeatmap.map((h, i) => (
                    <CircleMarker
                      key={i}
                      center={[h.lat, h.lng]}
                      radius={8 + h.intensity * 16}
                      pathOptions={{
                        color: h.intensity > 0.6 ? "#f87171" : h.intensity > 0.4 ? "#fbbf24" : "#34d399",
                        fillOpacity: 0.45,
                        weight: 1,
                      }}
                    />
                  ))}
                </MapContainer>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

function SliderRow({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <div>
      <div className="flex items-center justify-between">
        <Label>{label}</Label>
        <span className="text-xs tabular-nums text-muted-foreground">{(value * 100).toFixed(0)}%</span>
      </div>
      <Slider value={[value]} min={0} max={1} step={0.05} onValueChange={(v) => onChange(v[0]!)} className="mt-2" />
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-border/60 px-3 py-2">
      <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-base font-semibold tabular-nums">{value}</p>
    </div>
  );
}
