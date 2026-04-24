import { Link, useLocation } from "wouter";
import {
  LayoutDashboard,
  Package,
  AlertTriangle,
  BarChart3,
  Activity,
  Truck,
  Settings as SettingsIcon,
  Map as MapIcon,
} from "lucide-react";
import {
  useAlertsSummary,
  getAlertsSummaryQueryKey,
  useGetMe,
  getGetMeQueryKey,
} from "@workspace/api-client-react";
import { cn } from "@/lib/utils";
import { LogoMark } from "@/components/Logo";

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

const MOBILE_NAV = [
  { href: "/", label: "Home", icon: LayoutDashboard },
  { href: "/tracking", label: "Map", icon: MapIcon },
  { href: "/shipments", label: "Loads", icon: Package },
  { href: "/alerts", label: "Alerts", icon: AlertTriangle },
  { href: "/settings", label: "More", icon: SettingsIcon },
];

function isActive(location: string, href: string): boolean {
  if (href === "/") return location === "/";
  return location === href || location.startsWith(href + "/");
}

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
      <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-border bg-card/40 backdrop-blur md:flex">
        <div className="flex items-center gap-3 border-b border-border px-5 py-5">
          <div className="relative">
            <LogoMark className="h-10 w-10" />
            <span className="absolute -right-0.5 -top-0.5 h-2 w-2 animate-pulse rounded-full bg-emerald-500 ring-2 ring-card" />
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
            const active = isActive(location, item.href);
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
                  <span className="ml-auto rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-300">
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

      <div className="flex min-w-0 flex-1 flex-col pb-16 md:pb-0">
        <header className="sticky top-0 z-10 flex h-14 items-center justify-between border-b border-border bg-background/85 px-4 backdrop-blur md:px-6">
          <div className="flex items-center gap-2 md:gap-3">
            <div className="flex md:hidden">
              <LogoMark className="h-7 w-7" />
            </div>
            <div className="flex h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
            <p className="hidden text-xs uppercase tracking-[0.2em] text-muted-foreground sm:block">
              Mission Control · Live
            </p>
            <p className="text-xs font-semibold sm:hidden">RouteX</p>
          </div>
          <div className="flex items-center gap-3">
            {critical > 0 && (
              <div className="flex items-center gap-1.5 rounded-full border border-destructive/40 bg-destructive/10 px-2.5 py-1 text-xs text-destructive">
                <AlertTriangle className="h-3 w-3" />
                <span className="hidden sm:inline">{critical} critical</span>
                <span className="sm:hidden">{critical}</span>
              </div>
            )}
            <div className="hidden items-center gap-2 text-xs text-muted-foreground sm:flex">
              <span>{open} open alerts</span>
            </div>
          </div>
        </header>
        <main className="flex-1 px-4 py-4 md:px-6 md:py-6">{children}</main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-30 flex h-16 items-stretch border-t border-border bg-card/95 backdrop-blur md:hidden">
        {MOBILE_NAV.map((item) => {
          const active = isActive(location, item.href);
          const Icon = item.icon;
          const showBadge = item.href === "/alerts" && open > 0;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "relative flex flex-1 flex-col items-center justify-center gap-0.5 text-[10px]",
                active ? "text-primary" : "text-muted-foreground",
              )}
              data-testid={`mobile-nav-${item.label.toLowerCase()}`}
            >
              <Icon className="h-5 w-5" />
              <span>{item.label}</span>
              {showBadge && (
                <span className="absolute right-[28%] top-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[9px] font-semibold text-destructive-foreground">
                  {open > 9 ? "9+" : open}
                </span>
              )}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
