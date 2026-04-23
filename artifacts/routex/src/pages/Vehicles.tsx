import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useListVehicles,
  getListVehiclesQueryKey,
  useCreateVehicle,
} from "@workspace/api-client-react";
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
import { Truck } from "lucide-react";

export default function VehiclesPage() {
  const { data } = useListVehicles({ query: { queryKey: getListVehiclesQueryKey() } });
  const create = useCreateVehicle();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [plate, setPlate] = useState("");
  const [capacity, setCapacity] = useState(5000);
  const [efficiency, setEfficiency] = useState(8.5);
  const [type, setType] = useState("box");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    create.mutate(
      { data: { plate, capacityKg: capacity, fuelEfficiencyKmpl: efficiency, type } },
      {
        onSuccess: () => {
          toast({ title: "Vehicle added" });
          setPlate("");
          queryClient.invalidateQueries({ queryKey: getListVehiclesQueryKey() });
        },
      },
    );
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Fleet vehicles</h1>
        <p className="text-sm text-muted-foreground">Manage your active assets.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
                <tr>
                  <th className="px-3 py-3 text-left font-normal">Plate</th>
                  <th className="px-3 py-3 text-left font-normal">Type</th>
                  <th className="px-3 py-3 text-right font-normal">Capacity</th>
                  <th className="px-3 py-3 text-right font-normal">Efficiency</th>
                  <th className="px-3 py-3 text-left font-normal">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {(data?.items ?? []).map((v) => (
                  <tr key={v.id} className="hover-elevate">
                    <td className="px-3 py-3 font-mono text-xs">{v.plate}</td>
                    <td className="px-3 py-3 capitalize">{v.type}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{v.capacityKg.toFixed(0)} kg</td>
                    <td className="px-3 py-3 text-right tabular-nums">{v.fuelEfficiencyKmpl.toFixed(1)} kmpl</td>
                    <td className="px-3 py-3">
                      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] ${v.active ? "bg-emerald-500/15 text-emerald-400" : "bg-muted text-muted-foreground"}`}>
                        <span className="h-1.5 w-1.5 rounded-full bg-current" />
                        {v.active ? "Active" : "Idle"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card className="p-5">
          <div className="mb-3 flex items-center gap-2">
            <Truck className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-semibold">Add vehicle</h2>
          </div>
          <form onSubmit={submit} className="space-y-3">
            <div className="space-y-2">
              <Label>Plate</Label>
              <Input value={plate} required onChange={(e) => setPlate(e.target.value)} data-testid="input-plate" />
            </div>
            <div className="space-y-2">
              <Label>Capacity (kg)</Label>
              <Input type="number" value={capacity} onChange={(e) => setCapacity(Number(e.target.value))} />
            </div>
            <div className="space-y-2">
              <Label>Fuel efficiency (kmpl)</Label>
              <Input type="number" step="0.1" value={efficiency} onChange={(e) => setEfficiency(Number(e.target.value))} />
            </div>
            <div className="space-y-2">
              <Label>Type</Label>
              <Select value={type} onValueChange={setType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {["box", "container", "refrigerated", "flatbed"].map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <Button type="submit" className="w-full" disabled={create.isPending} data-testid="button-add-vehicle">
              {create.isPending ? "Adding…" : "Add vehicle"}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
