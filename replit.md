# TeamFlow — Project Management App

## Overview
A full-featured project management web app with Admin/Member roles, live dashboard, CRUD for projects/tasks/teams/members, activity log, notifications, Excel export, PDF reports, and admin settings.

## Architecture

### Monorepo Structure (pnpm workspaces)
```
artifacts/
  api-server/       — Express + Fastify backend, port 8080
  project-mgmt/     — React + Vite frontend, port 19365
lib/
  api-client-react/ — Orval-generated React Query hooks
  db/               — Drizzle ORM schema + migrations
```

### Backend (`artifacts/api-server`)
- **Framework**: Fastify with pino logging
- **Database**: PostgreSQL via Drizzle ORM
- **Routes**: `/api/auth`, `/api/members`, `/api/teams`, `/api/projects`, `/api/tasks`, `/api/dashboard`, `/api/activity`, `/api/notifications`, `/api/search`, `/api/settings`, `/api/export`
- **Seed data**: 8 members, 3 teams, 5 projects, 16 tasks, activity entries, notifications

### Frontend (`artifacts/project-mgmt`)
- **Framework**: React 18 + Vite + TypeScript
- **Routing**: Wouter
- **Styling**: Tailwind CSS + shadcn/ui, cerulean primary color theme
- **Data fetching**: TanStack Query (React Query) v5 with Orval-generated hooks
- **Key pages**: Login, Dashboard, Projects, Project Detail, Tasks, My Tasks, Teams, Members, Activity, Settings, Search

### API Client (`lib/api-client-react`)
- Generated from OpenAPI spec by Orval
- All hooks return `UseQueryResult<T>` — must destructure `.data` to get the array/object
- Hooks with params: `useX(params, options)` — pass `{}` as first arg if no filters needed
- Hooks without params: `useX(options)` — pass options directly as first arg

## Key Design Decisions

### Authentication
- Simple name-based login (no passwords)
- POST `/api/auth/login` with `{ name, role }` — creates member if not found
- Member stored in `localStorage` as `"currentMember"`
- `useCurrentMember()` hook provides `{ member, login, logout, isAdmin }`

### Deadline Lock Rule
- Tasks with `deadlineLocked: true` cannot have deadline changed by non-admins
- Backend: PATCH `/api/tasks/:id` returns 403 if non-admin tries to change locked deadline
- Frontend: date input disabled + Lock icon shown when `task.deadlineLocked && !isAdmin`

### Role-based Access
- Settings page hidden from sidebar for non-admins (only `role === "admin"` sees it)
- Delete/edit member buttons hidden for self and for non-admins
- Admin can add/remove team members

## Common Patterns

### React Query Hook Usage
```typescript
// ✅ Correct — destructure .data
const { data: projects } = useListProjects({}, { query: { queryKey: getListProjectsQueryKey() } });
const { data: teams } = useListTeams({ query: { queryKey: getListTeamsQueryKey() } }); // no params

// ❌ Wrong — hooks return UseQueryResult not the data directly
const projects = useListProjects({ query: { ... } });
```

### Select Components
- Radix UI Select does not allow `value=""` on SelectItem
- Use `value="none"` for "No team" / "Unassigned" options
- Handle in onValueChange: `v && v !== "none" ? parseInt(v) : null`

### Loading Guards
```typescript
if (!data) return <Skeleton />; // data is undefined before load
```

## Environment
- `DATABASE_URL` — PostgreSQL connection string (auto-provided by Replit)
- API server port: 8080
- Frontend dev port: 19365 (read from `PORT` env)

## Export Endpoints
- `GET /api/export/tasks/excel` — Excel download
- `GET /api/export/projects/pdf` — PDF report
- `GET /api/export/dashboard/pdf?memberId={id}` — Dashboard PDF
