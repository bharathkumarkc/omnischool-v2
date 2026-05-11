# OmniSchool v2 — custom ERP

Replaces the Frappe stack with a TypeScript monorepo: NestJS backend +
Refine.dev admin UI + Prisma/Postgres. Same JWT-scope contract, so
FlutterFlow stays unchanged.

## Layout

```
omnischool-v2/
├── apps/
│   ├── api/            NestJS backend (REST + WebSocket gateway)
│   └── admin/          Refine.dev admin UI (TBD)
├── packages/
│   ├── database/       Prisma schema + generated client
│   ├── shared-types/   TS types shared across apps (TBD)
│   └── auth-utils/     JWT/scope helpers (TBD)
├── deploy/             Compose + Caddy + scripts (TBD; mirror v1/deploy)
├── docker-compose.yml  Postgres + Redis + api + admin
└── README.md           you are here
```

## What's in this commit

- Monorepo scaffold: pnpm workspaces, Turborepo, TypeScript strict.
- Postgres + Redis via Docker Compose.
- Full Prisma schema covering: schools (tenants), users, students/guardians,
  courses + terms + enrollments, gradebooks, attendance, fees, transport
  (vehicles/routes/stops/trips/GPS pings/subscriptions), doubt registry,
  EduAI lesson planner, course dependency graph, admission CRM, in-app
  notifications, audit events.
- NestJS app foundation:
  - `JwtGuard` (bearer parsing + verify)
  - `ScopeGuard` reading the `@RequireScope(...)` decorator
  - `TenantGuard` pinning every request to the user's `schoolId`
  - `AuditInterceptor` writing every mutation to `audit_events`
  - `PrismaService` lifecycle-managed
- Auth module: password login, OTP request/verify (Redis-backed), refresh
  rotation, FCM device register/logout. Same scope catalogue as v1.
- Gradebook module (the reference vertical slice): controller, service,
  DTOs, curriculum-aware grade band logic + unit tests.

## What's still TODO (porting playbook)

Each remaining module follows the gradebook pattern exactly:

1. `apps/api/src/modules/<name>/dto.ts` — class-validator DTOs
2. `apps/api/src/modules/<name>/<name>.service.ts` — Prisma queries pinned to `schoolId`
3. `apps/api/src/modules/<name>/<name>.controller.ts` — REST endpoints with `@RequireScope`
4. `apps/api/src/modules/<name>/<name>.module.ts` — wire into `AppModule`
5. Spec file for any non-trivial pure logic
6. (Optional) WebSocket gateway for real-time events

Modules to port (rough order, priority first):

- [ ] `transport` — high-frequency GPS ingest + Haversine + alert classification
- [ ] `doubts` — state machine + Socket.IO room broadcast
- [ ] `lesson-planner` — BullMQ worker that calls Anthropic/OpenAI/Gemini
- [ ] `courses` — DAG validation + topological path + eligibility check
- [ ] `admissions` — 13-state machine + lead score + SLA scheduler
- [ ] `notifications` — FCM dispatch (firebase-admin) and in-app inbox
- [ ] `mobile` — aggregation endpoints (home dashboard, attendance, fees,
       timetable, calendar, announcements, assignments)
- [ ] `realtime` — Socket.IO gateway

Then on the admin side:

- [ ] Scaffold Refine.dev app (`pnpm create refine-app@latest apps/admin`)
- [ ] Generate CRUD pages from the OpenAPI spec exposed at `/api/docs`
- [ ] Override the dashboard, transport map, and admission Kanban with
       custom views

## Running locally

```bash
pnpm install
docker compose up -d postgres redis
cp .env.example .env       # then edit secrets
pnpm db:migrate            # creates tables from prisma/schema.prisma
pnpm db:seed               # seed first school + admin (TBD)
pnpm --filter @omnischool/api dev
# API at http://localhost:4000/api , Swagger at /api/docs
```

## Deploying to your Hostinger VPS

The v1 `deploy/` bundle (Caddy + UFW + Docker) is reusable. Replace the
Frappe compose with v2's `docker-compose.yml`. Your existing domains and
SSL keep working.

## Why this stack

| Concern | Choice | Replaces |
|---|---|---|
| Modular backend | NestJS modules + decorators | Frappe DocTypes |
| Schema/migrations | Prisma | bench migrate |
| Multi-tenant scoping | TenantGuard + schoolId in every where clause | permission_query_conditions |
| Auth | JWT (access + rotated refresh) + scopes | OAuth2 + scope hooks |
| Async jobs | BullMQ + Redis | Frappe RQ |
| Realtime | Socket.IO gateway | frappe.publish_realtime |
| Admin UI | Refine.dev (custom-overridable) | Frappe Desk |
| Mobile contract | unchanged — same `Authorization: Bearer` | unchanged |

Same hardware footprint. Better DX. Full control over UX.
