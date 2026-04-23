import { useState } from "react";
import { useLocation } from "wouter";
import { useCreateShipment } from "@workspace/api-client-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { CITIES } from "@/lib/cities";

const STEPS = ["Lane", "Cargo", "Review"];

export default function ShipmentNewPage() {
  const [, setLocation] = useLocation();
  const [step, setStep] = useState(0);
  const { toast } = useToast();
  const create = useCreateShipment();

  const [origin, setOrigin] = useState("Mumbai");
  const [destination, setDestination] = useState("Delhi");
  const [cargoType, setCargoType] = useState("electronics");
  const [weightKg, setWeightKg] = useState(1500);
  const [priority, setPriority] = useState("standard");
  const [slaHours, setSlaHours] = useState(24);

  const originCity = CITIES.find((c) => c.name === origin)!;
  const destCity = CITIES.find((c) => c.name === destination)!;

  const submit = () => {
    create.mutate(
      {
        data: {
          origin: originCity.name,
          destination: destCity.name,
          originLat: originCity.lat,
          originLng: originCity.lng,
          destLat: destCity.lat,
          destLng: destCity.lng,
          cargoType,
          weightKg,
          priority,
          slaHours,
        },
      },
      {
        onSuccess: (s) => {
          toast({ title: "Shipment created", description: s.trackingCode });
          setLocation(`/shipments/${s.id}`);
        },
        onError: (e) =>
          toast({
            title: "Could not create",
            description: e instanceof Error ? e.message : "Try again",
            variant: "destructive",
          }),
      },
    );
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">New shipment</h1>
        <p className="text-sm text-muted-foreground">3 quick steps. We&apos;ll score risk on submit.</p>
      </div>

      <div className="flex items-center gap-2">
        {STEPS.map((label, i) => (
          <div key={label} className="flex items-center gap-2">
            <div
              className={`flex h-7 w-7 items-center justify-center rounded-full text-xs ${
                i <= step ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
              }`}
            >
              {i + 1}
            </div>
            <span className={i <= step ? "text-sm" : "text-sm text-muted-foreground"}>{label}</span>
            {i < STEPS.length - 1 && <span className="mx-1 h-px w-8 bg-border" />}
          </div>
        ))}
      </div>

      <Card className="p-6">
        {step === 0 && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Origin</Label>
                <Select value={origin} onValueChange={setOrigin}>
                  <SelectTrigger data-testid="select-origin"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CITIES.map((c) => <SelectItem key={c.name} value={c.name}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Destination</Label>
                <Select value={destination} onValueChange={setDestination}>
                  <SelectTrigger data-testid="select-destination"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CITIES.map((c) => <SelectItem key={c.name} value={c.name}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
        )}
        {step === 1 && (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Cargo type</Label>
              <Select value={cargoType} onValueChange={setCargoType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["electronics", "pharma", "textiles", "fmcg", "auto-parts", "perishables"].map((c) => (
                    <SelectItem key={c} value={c}>{c}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Weight (kg)</Label>
                <Input type="number" value={weightKg} onChange={(e) => setWeightKg(Number(e.target.value))} data-testid="input-weight" />
              </div>
              <div className="space-y-2">
                <Label>SLA (hours)</Label>
                <Input type="number" value={slaHours} onChange={(e) => setSlaHours(Number(e.target.value))} data-testid="input-sla" />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Priority</Label>
              <Select value={priority} onValueChange={setPriority}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["standard", "high", "critical"].map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
        )}
        {step === 2 && (
          <div className="space-y-3 text-sm">
            <Row k="Lane" v={`${origin} → ${destination}`} />
            <Row k="Cargo" v={cargoType} />
            <Row k="Weight" v={`${weightKg} kg`} />
            <Row k="Priority" v={priority} />
            <Row k="SLA" v={`${slaHours}h`} />
          </div>
        )}

        <div className="mt-6 flex items-center justify-between">
          <Button variant="ghost" onClick={() => setStep(Math.max(0, step - 1))} disabled={step === 0}>
            Back
          </Button>
          {step < 2 ? (
            <Button onClick={() => setStep(step + 1)} data-testid="button-next">Continue</Button>
          ) : (
            <Button onClick={submit} disabled={create.isPending} data-testid="button-submit">
              {create.isPending ? "Creating…" : "Create shipment"}
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between border-b border-border/50 pb-2 last:border-0 capitalize">
      <span className="text-muted-foreground">{k}</span>
      <span>{v}</span>
    </div>
  );
}
