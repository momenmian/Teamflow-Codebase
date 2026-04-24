import { Router, type IRouter } from "express";
import { db, projectsTable, tasksTable, membersTable, teamsTable, taskAttachmentsTable, teamMembersTable } from "@workspace/db";
import { eq, ilike, sql, or } from "drizzle-orm";
import { SearchQueryParams } from "@workspace/api-zod";
import { and, ne } from "drizzle-orm";

const router: IRouter = Router();

router.get("/search", async (req, res): Promise<void> => {
  const params = SearchQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const q = `%${params.data.q}%`;

  const projectRows = await db
    .select()
    .from(projectsTable)
    .where(or(ilike(projectsTable.title, q), ilike(projectsTable.description ?? projectsTable.title, q)))
    .limit(10);

  const taskRows = await db
    .select()
    .from(tasksTable)
    .where(or(ilike(tasksTable.title, q), ilike(tasksTable.description ?? tasksTable.title, q)))
    .limit(10);

  const memberRows = await db
    .select()
    .from(membersTable)
    .where(ilike(membersTable.name, q))
    .limit(10);

  const projects = await Promise.all(
    projectRows.map(async (p) => {
      const [team] = p.teamId
        ? await db.select({ name: teamsTable.name }).from(teamsTable).where(eq(teamsTable.id, p.teamId))
        : [null];
      const taskStats = await db.select({ status: tasksTable.status }).from(tasksTable).where(eq(tasksTable.projectId, p.id));
      const taskCount = taskStats.length;
      const completedTaskCount = taskStats.filter((t) => t.status === "done").length;
      return { ...p, teamName: team?.name ?? null, taskCount, completedTaskCount, progress: taskCount > 0 ? Math.round((completedTaskCount / taskCount) * 100) : 0 };
    })
  );

  const tasks = await Promise.all(
    taskRows.map(async (task) => {
      const [proj] = await db.select({ title: projectsTable.title }).from(projectsTable).where(eq(projectsTable.id, task.projectId));
      const [assignee] = task.assigneeId
        ? await db.select({ name: membersTable.name, avatarColor: membersTable.avatarColor }).from(membersTable).where(eq(membersTable.id, task.assigneeId))
        : [null];
      const [countRow] = await db.select({ count: sql<number>`count(*)::int` }).from(taskAttachmentsTable).where(eq(taskAttachmentsTable.taskId, task.id));
      return { ...task, projectTitle: proj?.title ?? "", assigneeName: assignee?.name ?? null, assigneeColor: assignee?.avatarColor ?? null, attachmentCount: countRow?.count ?? 0 };
    })
  );

  const members = await Promise.all(
    memberRows.map(async (m) => {
      const [teamRow] = await db
        .select({ teamId: teamMembersTable.teamId, teamName: teamsTable.name })
        .from(teamMembersTable)
        .leftJoin(teamsTable, eq(teamMembersTable.teamId, teamsTable.id))
        .where(eq(teamMembersTable.memberId, m.id))
        .limit(1);
      const [countRow] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(tasksTable)
        .where(and(eq(tasksTable.assigneeId, m.id), ne(tasksTable.status, "done")));
      return { ...m, teamId: teamRow?.teamId ?? null, teamName: teamRow?.teamName ?? null, activeTaskCount: countRow?.count ?? 0 };
    })
  );

  res.json({ projects, tasks, members });
});

export default router;
