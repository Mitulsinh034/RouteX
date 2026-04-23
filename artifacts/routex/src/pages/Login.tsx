import { useState } from "react";
import { useLocation, Link } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { useLogin } from "@workspace/api-client-react";
import { setToken } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Radio, ArrowRight } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function LoginPage() {
  const [, setLocation] = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const queryClient = useQueryClient();
  const login = useLogin();
  const { toast } = useToast();

  const submit = (e: React.FormEvent, demo = false) => {
    e.preventDefault();
    const creds = demo ? { email: "demo@routex.ai", password: "Demo1234!" } : { email, password };
    login.mutate(
      { data: creds },
      {
        onSuccess: (data) => {
          setToken(data.token);
          queryClient.invalidateQueries();
          setLocation("/");
        },
        onError: (err) => {
          toast({
            title: "Sign in failed",
            description: err instanceof Error ? err.message : "Check credentials",
            variant: "destructive",
          });
        },
      },
    );
  };

  return (
    <div className="dark grid min-h-screen grid-cols-1 bg-background text-foreground md:grid-cols-2">
      <div className="hidden flex-col justify-between border-r border-border bg-card/40 p-12 md:flex">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Radio className="h-5 w-5" />
          </div>
          <div>
            <p className="text-base font-semibold">RouteX</p>
            <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              SmartRoute AI
            </p>
          </div>
        </div>
        <div className="space-y-6">
          <h1 className="text-4xl font-semibold leading-tight tracking-tight">
            Mission control for the world&apos;s most demanding fleets.
          </h1>
          <p className="max-w-md text-sm text-muted-foreground">
            Predictive risk scoring, route reoptimisation, and live telemetry — distilled into a
            single calm cockpit your operators can trust at 3am.
          </p>
          <div className="grid gap-3 text-xs text-muted-foreground sm:grid-cols-2">
            <Stat label="Active corridors" value="28" />
            <Stat label="Avg ETA accuracy" value="94.2%" />
            <Stat label="On-time SLA" value="92.8%" />
            <Stat label="Cost reduction" value="₹4.2M / mo" />
          </div>
        </div>
        <p className="text-xs text-muted-foreground">© 2026 RouteX Logistics Intelligence</p>
      </div>

      <div className="flex items-center justify-center px-6 py-12">
        <form onSubmit={submit} className="w-full max-w-sm space-y-6">
          <div>
            <p className="text-xs uppercase tracking-[0.25em] text-primary">Sign in</p>
            <h2 className="mt-2 text-2xl font-semibold tracking-tight">Welcome back, operator.</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Authenticate to access live fleet telemetry.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              data-testid="input-email"
              placeholder="operator@routex.ai"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              data-testid="input-password"
              placeholder="••••••••"
            />
          </div>
          <Button type="submit" className="w-full" disabled={login.isPending} data-testid="button-login">
            {login.isPending ? "Signing in…" : "Sign in"}
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={(e) => submit(e, true)}
            disabled={login.isPending}
            data-testid="button-demo"
          >
            Use demo account
          </Button>
          <p className="text-center text-xs text-muted-foreground">
            New here?{" "}
            <Link href="/register" className="text-primary hover:underline">Request access</Link>
          </p>
        </form>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-border/60 bg-background/40 p-3">
      <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">{label}</p>
      <p className="mt-1 text-base font-medium tabular-nums text-foreground">{value}</p>
    </div>
  );
}
