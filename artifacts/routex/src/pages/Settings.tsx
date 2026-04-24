import { useState } from "react";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetMe,
  getGetMeQueryKey,
  useLogout,
  useSimulatorStatus,
  getSimulatorStatusQueryKey,
  useStartSimulator,
  useStopSimulator,
  useAdminReset,
} from "@workspace/api-client-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { clearToken } from "@/lib/auth";
import { LogOut, Play, Square, AlertTriangle } from "lucide-react";

export default function SettingsPage() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { data: me } = useGetMe({ query: { queryKey: getGetMeQueryKey() } });
  const { data: status } = useSimulatorStatus({
    query: { queryKey: getSimulatorStatusQueryKey(), refetchInterval: 5000 },
  });
  const start = useStartSimulator();
  const stop = useStopSimulator();
  const logout = useLogout();
  const [confirmText, setConfirmText] = useState("");
  const reset = useAdminReset({
    mutation: {
      onSuccess: () => {
        toast({ title: "Workspace reset", description: "All shipments, vehicles, alerts, and history have been cleared." });
        queryClient.clear();
        setConfirmText("");
        setTimeout(() => window.location.reload(), 600);
      },
      onError: async (e: unknown) => {
        const err = e as { response?: Response; message?: string };
        let msg = err.message ?? "Reset failed";
        try {
          if (err.response) {
            const body = await err.response.clone().json();
            if (body?.error) msg = body.error;
          }
        } catch {
          // noop
        }
        toast({ title: "Cannot reset", description: msg, variant: "destructive" });
      },
    },
  });

  const handleLogout = async () => {
    await logout.mutateAsync();
    clearToken();
    queryClient.clear();
    setLocation("/login");
  };

  const canReset = me?.role === "admin" || me?.email === "demo@routex.ai";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
        <p className="text-sm text-muted-foreground">Operator profile and simulator controls.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Operator</p>
          <p className="mt-2 text-lg font-medium">{me?.name}</p>
          <p className="text-sm text-muted-foreground">{me?.email}</p>
          <p className="mt-1 text-xs uppercase tracking-[0.2em] text-muted-foreground">{me?.role}</p>
          <Button variant="outline" className="mt-5" onClick={handleLogout} data-testid="button-logout">
            <LogOut className="mr-2 h-4 w-4" /> Sign out
          </Button>
        </Card>

        <Card className="p-5">
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Telemetry simulator</p>
          <div className="mt-3 flex items-center gap-2">
            <span className={`flex h-2 w-2 rounded-full ${status?.running ? "bg-emerald-500 animate-pulse" : "bg-slate-400"}`} />
            <p className="text-sm">{status?.running ? "Running" : "Idle"}</p>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-md border border-border/60 px-3 py-2">
              <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Trucks</p>
              <p className="text-sm font-medium tabular-nums">{status?.truckCount ?? 0}</p>
            </div>
            <div className="rounded-md border border-border/60 px-3 py-2">
              <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Disruptions</p>
              <p className="text-sm font-medium tabular-nums">{status?.disruptionsInjected ?? 0}</p>
            </div>
          </div>
          <div className="mt-5 flex gap-2">
            <Button onClick={() => start.mutate()} disabled={status?.running} data-testid="button-start-sim">
              <Play className="mr-2 h-4 w-4" /> Start
            </Button>
            <Button variant="outline" onClick={() => stop.mutate()} disabled={!status?.running} data-testid="button-stop-sim">
              <Square className="mr-2 h-4 w-4" /> Stop
            </Button>
          </div>
        </Card>
      </div>

      <Card className="border-destructive/40 p-5">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-destructive" />
          <h2 className="text-sm font-semibold text-destructive">Danger zone</h2>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          Permanently clear all shipments, vehicles, alerts, telemetry, and route decisions from your workspace.
          Your account will remain. This action cannot be undone.
        </p>
        {!canReset ? (
          <p className="mt-4 rounded-md border border-border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
            Only the demo account or an admin operator can reset the workspace.
          </p>
        ) : (
          <div className="mt-4 max-w-md space-y-3">
            <div className="space-y-2">
              <Label htmlFor="confirm-reset">
                Type <span className="font-mono font-semibold text-destructive">DELETE</span> to enable the reset button
              </Label>
              <Input
                id="confirm-reset"
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder="DELETE"
                data-testid="input-confirm-reset"
              />
            </div>
            <Button
              variant="destructive"
              disabled={confirmText !== "DELETE" || reset.isPending}
              onClick={() => reset.mutate()}
              data-testid="button-reset-workspace"
            >
              {reset.isPending ? "Clearing…" : "Clear all data"}
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
}
