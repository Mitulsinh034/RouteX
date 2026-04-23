import { Link, useLocation } from "wouter";
import {
  LayoutDashboard,
  Package,
  AlertTriangle,
  BarChart3,
  Activity,
  Truck,
  Settings as SettingsIcon,
  Radio,
  Map as MapIcon,
} from "lucide-react";
import {
  useAlertsSummary,
  getAlertsSummaryQueryKey,
  useGetMe,
  getGetMeQueryKey,
} from "@workspace/api-client-react";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/tracking", label: "Tracking", icon: MapIcon },
  { href: "/shipments", label: "Shipments", icon: Package },
  { href: "/alerts", label: "Alerts", icon: AlertTriangle },
  { href: "/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/simulation", label: "Simulation", icon: Activity },
  { href: "/vehicles", label: "Vehicles", icon: Truck },
  { href: "/settings", label: "Settings", icon: SettingsIcon },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { data: summary } = useAlertsSummary({
    query: { queryKey: getAlertsSummaryQueryKey(), refetchInterval: 15000 },
  });
  const { data: me } = useGetMe({ query: { queryKey: getGetMeQueryKey() } });
  const open = summary?.unacknowledged ?? 0;
  const critical = summary?.critical ?? 0;

  return (
    <div className="flex min-h-screen w-full bg-background">
      <aside className="sticky top-0 flex h-screen w-60 shrink-0 flex-col border-r border-border bg-card/40 backdrop-blur">
        <div className="flex items-center gap-3 border-b border-border px-5 py-5">
          <div className="relative flex h-9 w-9 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Radio className="h-4 w-4" />
            <span className="absolute -right-1 -top-1 h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
          </div>
          <div>
            <p className="text-sm font-semibold leading-none tracking-tight">RouteX</p>
            <p className="mt-1 text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
              SmartRoute AI
            </p>
          </div>
        </div>
        <nav className="flex-1 space-y-0.5 px-3 py-4">
          {NAV.map((item) => {
            const active =
              item.href === "/"
                ? location === "/"
                : location === item.href || location.startsWith(item.href + "/");
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "group flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
                  active
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground",
                )}
                data-testid={`nav-${item.label.toLowerCase()}`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
                {item.href === "/alerts" && open > 0 && (
                  <span className="ml-auto rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-medium text-amber-300">
                    {open}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-border px-5 py-4">
          <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Operator</p>
          <p className="mt-1 truncate text-sm font-medium">{me?.name ?? "—"}</p>
          <p className="truncate text-xs text-muted-foreground">{me?.email ?? ""}</p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-border bg-background/80 px-6 backdrop-blur">
          <div className="flex items-center gap-3">
            <div className="flex h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
            <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
              Mission Control · Live
            </p>
          </div>
          <div className="flex items-center gap-4">
            {critical > 0 && (
              <div className="flex items-center gap-2 rounded-full border border-destructive/40 bg-destructive/10 px-3 py-1 text-xs text-destructive">
                <AlertTriangle className="h-3 w-3" />
                {critical} critical
              </div>
            )}
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span>{open} open alerts</span>
            </div>
          </div>
        </header>
        <main className="flex-1 px-6 py-6">{children}</main>
      </div>
    </div>
  );
}
