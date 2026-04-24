import { Router, type IRouter } from "express";
import { db, projectsTable, tasksTable, membersTable, teamMembersTable, teamsTable, activityLogsTable, taskAttachmentsTable } from "@workspace/db";
import { eq, sql, and, ne, lte } from "drizzle-orm";

const router: IRouter = Router();

router.get("/dashboard/summary", async (_req, res): Promise<void> => {
  const today = new Date().toISOString().split("T")[0];
  const nextWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];

  const allProjects = await db.select().from(projectsTable);
  const allTasks = await db.select().from(tasksTable);

  const totalProjects = allProjects.length;
  const activeProjects = allProjects.filter((p) => p.status === "active").length;
  const totalTasks = allTasks.length;
  const todoTasks = allTasks.filter((t) => t.status === "todo").length;
  const inProgressTasks = allTasks.filter((t) => t.status === "in-progress").length;
  const doneTasks = allTasks.filter((t) => t.status === "done").length;
  const overdueTasks = allTasks.filter((t) => t.dueDate && t.dueDate < today && t.status !== "done").length;

  const upcomingDeadlinesTasks = allTasks
    .filter((t) => t.dueDate && t.dueDate >= today && t.dueDate <= nextWeek && t.status !== "done")
    .sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""))
    .slice(0, 5);

  const upcomingDeadlines = await Promise.all(
    upcomingDeadlinesTasks.map(async (task) => {
      const [proj] = await db.select({ title: projectsTable.title }).from(projectsTable).where(eq(projectsTable.id, task.projectId));
      const [assignee] = task.assigneeId
        ? await db.select({ name: membersTable.name, avatarColor: membersTable.avatarColor }).from(membersTable).where(eq(membersTable.id, task.assigneeId))
        : [null];
      const [countRow] = await db.select({ count: sql<number>`count(*)::int` }).from(taskAttachmentsTable).where(eq(taskAttachmentsTable.taskId, task.id));
      return { ...task, projectTitle: proj?.title ?? "", assigneeName: assignee?.name ?? null, assigneeColor: assignee?.avatarColor ?? null, attachmentCount: countRow?.count ?? 0 };
    })
  );

  const recentActivityRows = await db
    .select()
    .from(activityLogsTable)
    .orderBy(sql`${activityLogsTable.createdAt} desc`)
    .limit(10);

  const recentActivity = await Promise.all(
    recentActivityRows.map(async (log) => {
      const [actor] = log.actorId
        ? await db.select({ name: membersTable.name, avatarColor: membersTable.avatarColor }).from(membersTable).where(eq(membersTable.id, log.actorId))
        : [null];
      return { ...log, actorName: actor?.name ?? null, actorColor: actor?.avatarColor ?? null };
    })
  );

  const projectProgress = await Promise.all(
    allProjects.slice(0, 6).map(async (project) => {
      const tasks = await db.select({ status: tasksTable.status, dueDate: tasksTable.dueDate }).from(tasksTable).where(eq(tasksTable.projectId, project.id));
      return {
        projectId: project.id,
        title: project.title,
        totalTasks: tasks.length,
        todoTasks: tasks.filter((t) => t.status === "todo").length,
        inProgressTasks: tasks.filter((t) => t.status === "in-progress").length,
        inReviewTasks: tasks.filter((t) => t.status === "in-review").length,
        doneTasks: tasks.filter((t) => t.status === "done").length,
        blockedTasks: tasks.filter((t) => t.status === "blocked").length,
        overdueTasks: tasks.filter((t) => t.dueDate && t.dueDate < today && t.status !== "done").length,
        progress: tasks.length > 0 ? Math.round((tasks.filter((t) => t.status === "done").length / tasks.length) * 100) : 0,
      };
    })
  );

  res.json({ totalProjects, activeProjects, totalTasks, todoTasks, inProgressTasks, doneTasks, overdueTasks, upcomingDeadlines, recentActivity, projectProgress });
});

router.get("/dashboard/team-workload", async (_req, res): Promise<void> => {
  const today = new Date().toISOString().split("T")[0];
  const teams = await db.select().from(teamsTable);

  const result = await Promise.all(
    teams.map(async (team) => {
      const memberRows = await db
        .select({ memberId: teamMembersTable.memberId })
        .from(teamMembersTable)
        .where(eq(teamMembersTable.teamId, team.id));

      const memberIds = memberRows.map((r) => r.memberId);
      const memberCount = memberIds.length;

      if (memberCount === 0) {
        return { teamId: team.id, teamName: team.name, totalTasks: 0, completedTasks: 0, overdueTasks: 0, memberCount: 0 };
      }

      const allMemberTasks = await Promise.all(
        memberIds.map((memberId) =>
          db.select({ status: tasksTable.status, dueDate: tasksTable.dueDate }).from(tasksTable).where(eq(tasksTable.assigneeId, memberId))
        )
      );

      const allTasks = allMemberTasks.flat();
      return {
        teamId: team.id,
        teamName: team.name,
        totalTasks: allTasks.length,
        completedTasks: allTasks.filter((t) => t.status === "done").length,
        overdueTasks: allTasks.filter((t) => t.dueDate && t.dueDate < today && t.status !== "done").length,
        memberCount,
      };
    })
  );

  res.json(result);
});

export default router;
