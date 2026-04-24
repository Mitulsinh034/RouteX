import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import LoginPage from "@/pages/Login";
import RegisterPage from "@/pages/Register";
import DashboardPage from "@/pages/Dashboard";
import TrackingPage from "@/pages/Tracking";
import TrackShipmentPage from "@/pages/TrackShipment";
import ShipmentsPage from "@/pages/Shipments";
import ShipmentNewPage from "@/pages/ShipmentNew";
import ShipmentDetailPage from "@/pages/ShipmentDetail";
import AlertsPage from "@/pages/Alerts";
import AnalyticsPage from "@/pages/Analytics";
import SimulationPage from "@/pages/Simulation";
import VehiclesPage from "@/pages/Vehicles";
import SettingsPage from "@/pages/Settings";
import { AppShell } from "@/components/AppShell";
import { AuthGate } from "@/components/AuthGate";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function Protected({ children }: { children: React.ReactNode }) {
  return (
    <AuthGate>
      <AppShell>{children}</AppShell>
    </AuthGate>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/login" component={LoginPage} />
      <Route path="/register" component={RegisterPage} />
      <Route path="/">
        <Protected>
          <DashboardPage />
        </Protected>
      </Route>
      <Route path="/tracking">
        <Protected>
          <TrackingPage />
        </Protected>
      </Route>
      <Route path="/shipments">
        <Protected>
          <ShipmentsPage />
        </Protected>
      </Route>
      <Route path="/shipments/new">
        <Protected>
          <ShipmentNewPage />
        </Protected>
      </Route>
      <Route path="/shipments/:id">
        {(params) => (
          <Protected>
            <ShipmentDetailPage id={params.id} />
          </Protected>
        )}
      </Route>
      <Route path="/track/:id">
        {(params) => (
          <Protected>
            <TrackShipmentPage id={params.id} />
          </Protected>
        )}
      </Route>
      <Route path="/alerts">
        <Protected>
          <AlertsPage />
        </Protected>
      </Route>
      <Route path="/analytics">
        <Protected>
          <AnalyticsPage />
        </Protected>
      </Route>
      <Route path="/simulation">
        <Protected>
          <SimulationPage />
        </Protected>
      </Route>
      <Route path="/vehicles">
        <Protected>
          <VehiclesPage />
        </Protected>
      </Route>
      <Route path="/settings">
        <Protected>
          <SettingsPage />
        </Protected>
      </Route>
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <div className="min-h-screen bg-background text-foreground">
            <Router />
          </div>
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
