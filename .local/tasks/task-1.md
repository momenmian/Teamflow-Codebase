---
title: Project Management Tool — Full Featured
---
# Project Management Tool — Full Featured

  ## What & Why
  Build a full-stack, modern project management web app for all teams. Must be highly user-friendly with clean, modern UI that works great on both desktop and mobile. Includes an admin role system where admins have elevated privileges and full control over all settings and features.

  ## Done looks like
  - **Auth / Roles**: Two roles — Admin and Member. Admins can do everything; Members have restricted actions.
  - **Deadline lock rule**: Once a task has an assignee, the due date is locked for regular Members. Only Admins can modify the deadline after assignment.
  - **Dashboard**: Live stats — total projects, tasks by status (todo / in-progress / done), overdue count, team activity feed, project progress bars, upcoming deadlines.
  - **Projects**: Full CRUD — title, description, status (planning/active/on-hold/completed), assigned team, start date, end date, priority. Progress indicator.
  - **Tasks**: Full CRUD within projects — title, description, priority (low/medium/high/critical), status (todo/in-progress/in-review/done/blocked), assignee, due date, labels/tags, file attachments. Task deadline lock enforced.
  - **Teams**: Create/edit/delete teams, add/remove members from teams.
  - **Members**: Directory of all members with name, role (admin/member), team, avatar initials, active task count.
  - **Activity log**: Timestamped feed of all actions across projects (created, updated, assigned, completed, etc.).
  - **My Tasks view**: Each member can see tasks assigned to them across all projects.
  - **Search & filter**: Filter tasks by status, priority, assignee, due date; search across projects and tasks.
  - **File attachments on tasks**: Members can upload files to tasks; Admins can enable/disable this feature from Settings.
  - **In-app notifications**: Bell icon with notification feed for assignments, mentions, deadline reminders; Admins can configure which notification types are active from Settings.
  - **Real-time / live updates**: Task and project changes reflect without full page reload (polling or SSE); Admins can toggle live update frequency from Settings.
  - **Excel export**: Export tasks (for a project or all projects) to a .xlsx file with all fields — title, status, priority, assignee, team, due date, created date. Available to all users from the tasks and projects views.
  - **PDF report export**: Generate a formatted PDF report for a project or the full dashboard — includes project summary, task breakdown by status/priority, overdue items, team workload, and progress charts. Available to all users; Admins can also export a full workspace-wide report.
  - **Admin Settings panel**: A dedicated Settings page only visible to Admins with toggles/controls for: enabling file attachments, configuring notification types, setting live-update polling interval, managing member roles, adjusting deadline-lock policy, and configuring export options (watermark on PDFs, export column selection for Excel).
  - **Login**: Simple username-based login with role selection (Admin / Member) — no password required for this version; Admin can manage member accounts from Settings.
  - **Responsive design**: Fully functional and polished on mobile and desktop.
  - All data in PostgreSQL; realistic seed data on first run.

  ## Out of scope
  - OAuth / social login (Google, GitHub, etc.)
  - Email delivery for notifications (in-app only)
  - Native mobile app (responsive web covers mobile)

  ## Tasks
  1. **Database schema** — Define Drizzle ORM schema for: members (with role field), teams, team_members, projects, tasks (with assignee_id, deadline_locked flag, attachment support), activity_logs, notifications, task_labels, and app_settings (key-value store for admin-controlled feature flags).

  2. **OpenAPI spec + codegen** — Write full OpenAPI spec: CRUD for all entities, deadline-lock enforcement, dashboard summary, recent activity feed, my-tasks, project progress, tasks-by-status, search, notifications feed, file attachment upload/list/delete, admin settings read/write, Excel export endpoint (returns .xlsx), and PDF report export endpoint (returns .pdf). Run codegen.

  3. **API route handlers** — Express handlers for all endpoints. Enforce deadline lock server-side. Admin-only guards on settings and role-change endpoints. File upload handling. Notification creation on task assignment/update. Excel export using a server-side xlsx library. PDF report generation using a server-side PDF library with project summary, task stats, and charts. Seed realistic data (3 teams, 8 members including 1 admin, 5 projects, 20+ tasks, sample notifications).

  4. **Frontend (React + Vite, responsive)** — Full UI with dashboard, projects, tasks, teams, members, my-tasks, notifications, and admin settings pages. Export buttons on tasks list and project detail pages triggering Excel download. PDF report button on dashboard and project pages triggering PDF download. Role-aware UI throughout. Fully responsive for mobile and desktop.

  ## Relevant files
  - `lib/api-spec/openapi.yaml`
  - `lib/db/src/schema/index.ts`
  - `artifacts/api-server/src/routes/index.ts`
  - `artifacts/api-server/src/app.ts`
  - `lib/api-client-react/src/generated/api.ts`