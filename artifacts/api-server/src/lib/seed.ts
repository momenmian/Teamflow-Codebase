import { db } from "@workspace/db";
import {
  membersTable,
  teamsTable,
  teamMembersTable,
  projectsTable,
  tasksTable,
  activityLogsTable,
  notificationsTable,
  appSettingsTable,
} from "@workspace/db";
import { logger } from "./logger";

export async function seedDatabase() {
  const existing = await db.select().from(membersTable).limit(1);
  if (existing.length > 0) {
    logger.info("Database already seeded, skipping");
    return;
  }

  logger.info("Seeding database...");

  const [alice] = await db.insert(membersTable).values({ name: "Alice Chen", email: "alice@teamflow.io", role: "admin", avatarColor: "#6366f1" }).returning();
  const [bob] = await db.insert(membersTable).values({ name: "Bob Martinez", email: "bob@teamflow.io", role: "member", avatarColor: "#f59e0b" }).returning();
  const [carol] = await db.insert(membersTable).values({ name: "Carol Kim", email: "carol@teamflow.io", role: "member", avatarColor: "#10b981" }).returning();
  const [david] = await db.insert(membersTable).values({ name: "David Park", email: "david@teamflow.io", role: "member", avatarColor: "#ef4444" }).returning();
  const [emma] = await db.insert(membersTable).values({ name: "Emma Wilson", email: "emma@teamflow.io", role: "member", avatarColor: "#8b5cf6" }).returning();
  const [frank] = await db.insert(membersTable).values({ name: "Frank Lee", email: "frank@teamflow.io", role: "member", avatarColor: "#06b6d4" }).returning();
  const [grace] = await db.insert(membersTable).values({ name: "Grace Taylor", email: "grace@teamflow.io", role: "member", avatarColor: "#f97316" }).returning();
  const [henry] = await db.insert(membersTable).values({ name: "Henry Brown", email: "henry@teamflow.io", role: "member", avatarColor: "#84cc16" }).returning();

  const [engineering] = await db.insert(teamsTable).values({ name: "Engineering", description: "Frontend and backend engineers", color: "#6366f1" }).returning();
  const [design] = await db.insert(teamsTable).values({ name: "Design", description: "Product design and UX", color: "#f59e0b" }).returning();
  const [marketing] = await db.insert(teamsTable).values({ name: "Marketing", description: "Growth and marketing team", color: "#10b981" }).returning();

  await db.insert(teamMembersTable).values([
    { teamId: engineering.id, memberId: alice.id },
    { teamId: engineering.id, memberId: bob.id },
    { teamId: engineering.id, memberId: carol.id },
    { teamId: design.id, memberId: david.id },
    { teamId: design.id, memberId: emma.id },
    { teamId: marketing.id, memberId: frank.id },
    { teamId: marketing.id, memberId: grace.id },
    { teamId: marketing.id, memberId: henry.id },
  ]);

  const today = new Date();
  const nextWeek = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
  const nextMonth = new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000);
  const yesterday = new Date(today.getTime() - 1 * 24 * 60 * 60 * 1000);

  const fmtDate = (d: Date) => d.toISOString().split("T")[0];

  const [proj1] = await db.insert(projectsTable).values({ title: "Platform Redesign", description: "Complete overhaul of the user-facing platform with new design system", status: "active", priority: "high", teamId: engineering.id, startDate: fmtDate(new Date(today.getTime() - 14 * 24 * 60 * 60 * 1000)), endDate: fmtDate(nextMonth) }).returning();
  const [proj2] = await db.insert(projectsTable).values({ title: "Mobile App v2", description: "Second major version of the mobile application", status: "active", priority: "critical", teamId: engineering.id, startDate: fmtDate(new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000)), endDate: fmtDate(nextWeek) }).returning();
  const [proj3] = await db.insert(projectsTable).values({ title: "Brand Refresh", description: "Updated brand guidelines and visual identity", status: "planning", priority: "medium", teamId: design.id, startDate: fmtDate(today), endDate: fmtDate(nextMonth) }).returning();
  const [proj4] = await db.insert(projectsTable).values({ title: "Q4 Campaign", description: "Q4 marketing and growth campaign", status: "active", priority: "high", teamId: marketing.id, startDate: fmtDate(new Date(today.getTime() - 3 * 24 * 60 * 60 * 1000)), endDate: fmtDate(nextWeek) }).returning();
  const [proj5] = await db.insert(projectsTable).values({ title: "API Integration", description: "Third-party API integrations for partners", status: "on-hold", priority: "low", teamId: engineering.id }).returning();

  const tasks = await db.insert(tasksTable).values([
    { title: "Design system audit", description: "Review all existing components and identify inconsistencies", projectId: proj1.id, status: "done", priority: "high", assigneeId: david.id, dueDate: fmtDate(yesterday), deadlineLocked: true, labels: ["design", "audit"] },
    { title: "Component library setup", description: "Set up shadcn/ui with custom theme tokens", projectId: proj1.id, status: "done", priority: "high", assigneeId: alice.id, dueDate: fmtDate(yesterday), deadlineLocked: true, labels: ["frontend", "setup"] },
    { title: "Navigation redesign", description: "Redesign main navigation to improve discoverability", projectId: proj1.id, status: "in-progress", priority: "medium", assigneeId: bob.id, dueDate: fmtDate(nextWeek), deadlineLocked: true, labels: ["frontend", "design"] },
    { title: "Dashboard page", description: "Build new dashboard with live metrics", projectId: proj1.id, status: "in-progress", priority: "high", assigneeId: carol.id, dueDate: fmtDate(nextWeek), deadlineLocked: true, labels: ["frontend"] },
    { title: "Settings page", description: "New settings page with improved UX", projectId: proj1.id, status: "todo", priority: "low", assigneeId: bob.id, dueDate: fmtDate(nextMonth), deadlineLocked: false, labels: ["frontend"] },
    { title: "Mobile authentication", description: "Implement biometric and PIN authentication", projectId: proj2.id, status: "in-progress", priority: "critical", assigneeId: alice.id, dueDate: fmtDate(nextWeek), deadlineLocked: true, labels: ["mobile", "auth"] },
    { title: "Push notifications", description: "Set up push notification infrastructure", projectId: proj2.id, status: "todo", priority: "high", assigneeId: bob.id, dueDate: fmtDate(nextWeek), deadlineLocked: false, labels: ["mobile", "backend"] },
    { title: "Offline mode", description: "Cache critical data for offline access", projectId: proj2.id, status: "blocked", priority: "medium", assigneeId: carol.id, dueDate: fmtDate(yesterday), deadlineLocked: true, labels: ["mobile"] },
    { title: "App store submission", description: "Prepare and submit to App Store and Play Store", projectId: proj2.id, status: "todo", priority: "critical", assigneeId: alice.id, dueDate: fmtDate(nextWeek), deadlineLocked: false, labels: ["mobile", "release"] },
    { title: "Logo concepts", description: "Initial logo direction explorations", projectId: proj3.id, status: "in-review", priority: "high", assigneeId: emma.id, dueDate: fmtDate(nextWeek), deadlineLocked: false, labels: ["design", "branding"] },
    { title: "Color palette", description: "Define primary and secondary color system", projectId: proj3.id, status: "todo", priority: "medium", assigneeId: david.id, dueDate: fmtDate(nextMonth), deadlineLocked: false, labels: ["design"] },
    { title: "Launch email sequence", description: "Write and schedule 5-email launch sequence", projectId: proj4.id, status: "in-progress", priority: "high", assigneeId: grace.id, dueDate: fmtDate(nextWeek), deadlineLocked: true, labels: ["marketing", "email"] },
    { title: "Social media content", description: "Create 30 days of social content", projectId: proj4.id, status: "todo", priority: "medium", assigneeId: henry.id, dueDate: fmtDate(nextWeek), deadlineLocked: false, labels: ["marketing", "content"] },
    { title: "Landing page copy", description: "Final copy for Q4 campaign landing page", projectId: proj4.id, status: "done", priority: "high", assigneeId: frank.id, dueDate: fmtDate(yesterday), deadlineLocked: true, labels: ["marketing", "copy"] },
    { title: "Stripe integration", description: "Payment processing integration", projectId: proj5.id, status: "todo", priority: "high", assigneeId: alice.id, labels: ["backend", "payments"] },
    { title: "Webhook handler", description: "Handle payment and integration webhooks", projectId: proj5.id, status: "todo", priority: "medium", assigneeId: bob.id, labels: ["backend"] },
    { title: "OAuth provider setup", description: "Configure Google and GitHub OAuth for partner logins", projectId: proj5.id, status: "todo", priority: "medium", assigneeId: carol.id, labels: ["backend", "auth"] },
    { title: "Rate limiting middleware", description: "Implement per-client rate limiting on API endpoints", projectId: proj5.id, status: "in-progress", priority: "high", assigneeId: alice.id, dueDate: fmtDate(nextWeek), labels: ["backend", "security"] },
    { title: "Typography system", description: "Define font scales, weights, and line heights for brand", projectId: proj3.id, status: "todo", priority: "low", assigneeId: emma.id, dueDate: fmtDate(nextMonth), labels: ["design"] },
    { title: "A/B test landing page", description: "Run conversion test on two headline variants", projectId: proj4.id, status: "todo", priority: "medium", assigneeId: frank.id, dueDate: fmtDate(nextWeek), labels: ["marketing"] },
    { title: "Performance profiling", description: "Profile and optimize slow render paths in dashboard", projectId: proj1.id, status: "todo", priority: "medium", assigneeId: carol.id, dueDate: fmtDate(nextMonth), labels: ["frontend", "performance"] },
    { title: "Dark mode implementation", description: "Implement dark mode using CSS variables and theme tokens", projectId: proj1.id, status: "todo", priority: "low", assigneeId: bob.id, dueDate: fmtDate(nextMonth), labels: ["frontend", "ui"] },
    { title: "Biometric fallback", description: "Add PIN code fallback when biometric fails", projectId: proj2.id, status: "todo", priority: "high", assigneeId: carol.id, dueDate: fmtDate(nextWeek), labels: ["mobile", "auth"] },
    { title: "Influencer outreach list", description: "Build and qualify influencer shortlist for Q4", projectId: proj4.id, status: "in-progress", priority: "low", assigneeId: grace.id, dueDate: fmtDate(nextMonth), labels: ["marketing"] },
  ]).returning();

  await db.insert(activityLogsTable).values([
    { actorId: alice.id, action: "created project", entityType: "project", entityId: proj1.id, entityTitle: proj1.title, projectId: proj1.id },
    { actorId: bob.id, action: "completed task", entityType: "task", entityId: tasks[1].id, entityTitle: tasks[1].title, projectId: proj1.id },
    { actorId: carol.id, action: "started task", entityType: "task", entityId: tasks[3].id, entityTitle: tasks[3].title, projectId: proj1.id },
    { actorId: alice.id, action: "created project", entityType: "project", entityId: proj2.id, entityTitle: proj2.title, projectId: proj2.id },
    { actorId: david.id, action: "submitted for review", entityType: "task", entityId: tasks[9].id, entityTitle: tasks[9].title, projectId: proj3.id },
    { actorId: grace.id, action: "started task", entityType: "task", entityId: tasks[11].id, entityTitle: tasks[11].title, projectId: proj4.id },
    { actorId: frank.id, action: "completed task", entityType: "task", entityId: tasks[13].id, entityTitle: tasks[13].title, projectId: proj4.id },
    { actorId: alice.id, action: "added member to team", entityType: "team", entityId: engineering.id, entityTitle: engineering.name },
  ]);

  await db.insert(notificationsTable).values([
    { memberId: bob.id, message: "You have been assigned to Navigation redesign", type: "assignment", taskId: tasks[2].id, projectId: proj1.id, read: false },
    { memberId: carol.id, message: "Offline mode is overdue", type: "deadline", taskId: tasks[7].id, projectId: proj2.id, read: false },
    { memberId: alice.id, message: "App store submission is due soon", type: "deadline", taskId: tasks[8].id, projectId: proj2.id, read: true },
    { memberId: henry.id, message: "You have been assigned to Social media content", type: "assignment", taskId: tasks[12].id, projectId: proj4.id, read: false },
    { memberId: david.id, message: "Logo concepts moved to in-review", type: "update", taskId: tasks[9].id, projectId: proj3.id, read: false },
  ]);

  const defaultSettings = [
    { key: "fileAttachmentsEnabled", value: "true" },
    { key: "notifyOnAssignment", value: "true" },
    { key: "notifyOnDeadline", value: "true" },
    { key: "notifyOnStatusChange", value: "false" },
    { key: "pollingIntervalSeconds", value: "30" },
    { key: "deadlineLockPolicy", value: "on_assignment" },
    { key: "pdfWatermark", value: "TeamFlow" },
    { key: "excelIncludeDescription", value: "true" },
  ];
  for (const s of defaultSettings) {
    await db.insert(appSettingsTable).values(s).onConflictDoNothing();
  }

  logger.info("Database seeded successfully");
}
