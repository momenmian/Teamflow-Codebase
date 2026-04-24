import { Router, type IRouter } from "express";
import { db, projectsTable, tasksTable, teamsTable } from "@workspace/db";
import { eq, sql, and } from "drizzle-orm";
import {
  CreateProjectBody,
  UpdateProjectBody,
  GetProjectParams,
  UpdateProjectParams,
  DeleteProjectParams,
  ListProjectsQueryParams,
  ListProjectTasksParams,
  ListProjectTasksQueryParams,
  GetProjectProgressParams,
} from "@workspace/api-zod";
import { membersTable, taskAttachmentsTable } from "@workspace/db";
import { logActivity } from "../lib/activity";
import { getRequesterId, requireAdmin } from "../lib/rbac";

const router: IRouter = Router();

async function getProjectWithDetails(projectId: number) {
  const [project] = await db.select().from(projectsTable).where(eq(projectsTable.id, projectId));
  if (!project) return null;

  const [team] = project.teamId
    ? await db.select({ name: teamsTable.name }).from(teamsTable).where(eq(teamsTable.id, project.teamId))
    : [null];

  const taskRows = await db.select({ status: tasksTable.status }).from(tasksTable).where(eq(tasksTable.projectId, projectId));
  const taskCount = taskRows.length;
  const completedTaskCount = taskRows.filter((t) => t.status === "done").length;
  const progress = taskCount > 0 ? Math.round((completedTaskCount / taskCount) * 100) : 0;

  return {
    ...project,
    teamName: team?.name ?? null,
    taskCount,
    completedTaskCount,
    progress,
  };
}

router.get("/projects", async (req, res): Promise<void> => {
  const params = ListProjectsQueryParams.safeParse(req.query);
  const conditions = [];
  if (params.success && params.data.teamId) conditions.push(eq(projectsTable.teamId, params.data.teamId));
  if (params.success && params.data.status) conditions.push(eq(projectsTable.status, params.data.status));
  if (params.success && params.data.priority) conditions.push(eq(projectsTable.priority, params.data.priority));

  const projects = conditions.length > 0
    ? await db.select().from(projectsTable).where(and(...conditions)).orderBy(projectsTable.createdAt)
    : await db.select().from(projectsTable).orderBy(projectsTable.createdAt);

  const result = await Promise.all(projects.map((p) => getProjectWithDetails(p.id)));
  res.json(result.filter(Boolean));
});

router.post("/projects", async (req, res): Promise<void> => {
  const isAdmin = await requireAdmin(getRequesterId(req), res);
  if (!isAdmin) return;

  const parsed = CreateProjectBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const requesterId = getRequesterId(req);
  const [project] = await db.insert(projectsTable).values(parsed.data).returning();
  await logActivity({ action: "created project", entityType: "project", entityId: project.id, entityTitle: project.title, projectId: project.id, actorId: requesterId ?? null });
  const detail = await getProjectWithDetails(project.id);
  res.status(201).json(detail);
});

router.get("/projects/:id", async (req, res): Promise<void> => {
  const params = GetProjectParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const detail = await getProjectWithDetails(params.data.id);
  if (!detail) {
    res.status(404).json({ error: "Project not found" });
    return;
  }

  res.json(detail);
});

router.patch("/projects/:id", async (req, res): Promise<void> => {
  const isAdmin = await requireAdmin(getRequesterId(req), res);
  if (!isAdmin) return;

  const params = UpdateProjectParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateProjectBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  await db.update(projectsTable).set(parsed.data).where(eq(projectsTable.id, params.data.id));
  const detail = await getProjectWithDetails(params.data.id);
  if (!detail) {
    res.status(404).json({ error: "Project not found" });
    return;
  }

  res.json(detail);
});

router.delete("/projects/:id", async (req, res): Promise<void> => {
  const isAdmin = await requireAdmin(getRequesterId(req), res);
  if (!isAdmin) return;

  const params = DeleteProjectParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  await db.delete(projectsTable).where(eq(projectsTable.id, params.data.id));
  res.sendStatus(204);
});

router.get("/projects/:id/tasks", async (req, res): Promise<void> => {
  const pathParams = ListProjectTasksParams.safeParse(req.params);
  const queryParams = ListProjectTasksQueryParams.safeParse(req.query);
  if (!pathParams.success) {
    res.status(400).json({ error: pathParams.error.message });
    return;
  }

  const conditions = [eq(tasksTable.projectId, pathParams.data.id)];
  if (queryParams.success) {
    if (queryParams.data.status) conditions.push(eq(tasksTable.status, queryParams.data.status));
    if (queryParams.data.priority) conditions.push(eq(tasksTable.priority, queryParams.data.priority));
    if (queryParams.data.assigneeId) conditions.push(eq(tasksTable.assigneeId, queryParams.data.assigneeId));
  }

  const tasks = await db.select().from(tasksTable).where(and(...conditions)).orderBy(tasksTable.createdAt);
  const [proj] = await db.select({ title: projectsTable.title }).from(projectsTable).where(eq(projectsTable.id, pathParams.data.id));

  const result = await Promise.all(
    tasks.map(async (task) => {
      const [assignee] = task.assigneeId
        ? await db.select({ name: membersTable.name, avatarColor: membersTable.avatarColor }).from(membersTable).where(eq(membersTable.id, task.assigneeId))
        : [null];
      const [countRow] = await db.select({ count: sql<number>`count(*)::int` }).from(taskAttachmentsTable).where(eq(taskAttachmentsTable.taskId, task.id));
      return {
        ...task,
        projectTitle: proj?.title ?? "",
        assigneeName: assignee?.name ?? null,
        assigneeColor: assignee?.avatarColor ?? null,
        attachmentCount: countRow?.count ?? 0,
      };
    })
  );

  res.json(result);
});

router.get("/projects/:id/progress", async (req, res): Promise<void> => {
  const params = GetProjectProgressParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [project] = await db.select().from(projectsTable).where(eq(projectsTable.id, params.data.id));
  if (!project) {
    res.status(404).json({ error: "Project not found" });
    return;
  }

  const tasks = await db.select({ status: tasksTable.status, dueDate: tasksTable.dueDate }).from(tasksTable).where(eq(tasksTable.projectId, params.data.id));
  const today = new Date().toISOString().split("T")[0];

  const stats = {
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

  res.json(stats);
});

export default router;
