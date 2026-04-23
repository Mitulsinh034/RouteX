# RouteX — SmartRoute AI

Production-ready logistics intelligence cockpit. Live fleet telemetry, predictive
risk scoring, route reoptimisation, alerts, analytics, and disruption simulation.

## Stack
- **Frontend** (`artifacts/routex`): React + Vite + Tailwind v4, wouter, TanStack Query,
  Recharts, Leaflet (CARTO dark tiles), Framer Motion, shadcn/ui.
- **Backend** (`artifacts/api-server`): TypeScript Express 5, mounted at `/api`.
  Drizzle ORM on PostgreSQL. JS-based ML risk scoring (sigmoid + SHAP-style
  attribution). In-memory pub/sub fleet simulator (3s tick, disruption injector
  every 60–120s).
- **Spec-first**: `lib/api-spec` OpenAPI → `lib/api-zod` (zod runtime) and
  `lib/api-client-react` (orval-generated TanStack Query hooks).
- **DB**: `lib/db` Drizzle schema — users, vehicles, shipments, alerts,
  route_decisions, telemetry. Push with `pnpm --filter @workspace/db run push`.

## Frontend wiring
- `src/main.tsx` calls `setBaseUrl("/api")` and `setAuthTokenGetter(...)` so
  generated hooks transparently hit the proxied API server.
- Dark mode forced on `document.documentElement`.
- Auth token stored in `localStorage` under `routex_token`.
- Pages: Login, Register, Dashboard, Shipments, ShipmentNew (3-step), ShipmentDetail
  (risk gauge + SHAP bar + map + timeline), Alerts (bulk ack + CSV export),
  Analytics, Simulation (heatmap + reroute suggestion), Vehicles, Settings.

## Demo
- Email: `demo@routex.ai`
- Password: `Demo1234!`
- Database is auto-seeded on first boot (15 shipments, 5 vehicles, 20 alerts).
- Telemetry simulator auto-starts at boot; pause/resume from Settings.

## Workflows
- `artifacts/api-server: API Server` — Express on port 8080.
- `artifacts/routex: web` — Vite dev server.
- `artifacts/mockup-sandbox: Component Preview Server` — design sandbox.
