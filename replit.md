# RouteX — SmartRoute AI

Production-ready logistics intelligence cockpit. Live fleet telemetry, predictive
risk scoring, route reoptimisation, alerts, analytics, and disruption simulation.

## Stack
- **Frontend** (`artifacts/routex`): React + Vite + Tailwind v4 (LIGHT theme),
  wouter, TanStack Query, Recharts, Leaflet (CARTO light tiles), Framer Motion,
  shadcn/ui. Mobile responsive with bottom-tab nav under md breakpoint.
- **Backend** (`artifacts/api-server`): TypeScript Express 5, mounted at `/api`.
  Drizzle ORM on PostgreSQL. JS-based ML risk scoring (sigmoid + SHAP-style
  attribution). In-memory pub/sub fleet simulator (3s tick, disruption injector
  every 60–120s).
- **Spec-first**: `lib/api-spec` OpenAPI → `lib/api-zod` (zod runtime) and
  `lib/api-client-react` (orval-generated TanStack Query hooks). Regenerate with
  `pnpm --filter @workspace/api-spec run codegen`.
- **DB**: `lib/db` Drizzle schema — users, vehicles, shipments, alerts,
  route_decisions, telemetry. Push with `pnpm --filter @workspace/db run push`.

## Frontend wiring
- `src/main.tsx` calls `setBaseUrl("/api")` and `setAuthTokenGetter(...)` so
  generated hooks transparently hit the proxied API server.
- Auth token stored in `localStorage` under `routex_token`.
- Logo: PNG at `attached_assets/<gemini-logo>.png` referenced via `@assets` alias
  in AppShell, Login, Register, AuthGate, favicon. Tagline: "Smarter Routes.
  Stronger Supply Chains."
- shadcn `dialog` and `alert-dialog` use `z-[2000]/[2001]` so modals render
  above Leaflet (which uses 400–1000).
- Pages: Login, Register, Dashboard, Tracking (full-screen Leaflet, click-to-
  optimize), Shipments (with Track quick link), ShipmentNew (3-step),
  ShipmentDetail (Live track / Complete / Cancel actions + risk gauge + SHAP +
  map + timeline), TrackShipment `/track/:id` (per-shipment live map with
  speed/heading/ETA/SLA/weather/traffic/risk side panel + mobile drawer),
  Alerts (bulk ack + CSV), Analytics, Simulation, Vehicles (with delete +
  409 active-shipment guard), Settings (operator + simulator + Danger Zone
  reset gated on demo/admin with type-DELETE confirmation).

## Backend admin/lifecycle endpoints
- `PATCH /api/shipments/{id}/complete` — mark delivered (progress=1).
- `PATCH /api/shipments/{id}/cancel` — cancel + auto-acknowledge open alerts.
- `GET /api/shipments/{id}/traffic` — speed/heading/weather/traffic snapshot.
- `DELETE /api/vehicles/{id}` — 409 if vehicle has active shipments.
- `POST /api/admin/reset` — wipes shipments/vehicles/alerts/telemetry/decisions
  and other users; current user kept. Restricted to `role=admin` or
  `email=demo@routex.ai`.

## Demo
- Email: `demo@routex.ai`
- Password: `Demo1234!`
- Database is auto-seeded on first boot (15 shipments, 5 vehicles, 20 alerts).
- Telemetry simulator auto-starts at boot; pause/resume from Settings.

## Workflows
- `artifacts/api-server: API Server` — Express on port 8080.
- `artifacts/routex: web` — Vite dev server.
- `artifacts/mockup-sandbox: Component Preview Server` — design sandbox.
