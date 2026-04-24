import { Router, type IRouter } from "express";
import { db, tasksTable, projectsTable, membersTable, taskAttachmentsTable, appSettingsTable, notificationsTable } from "@workspace/db";
import { eq, sql, and } from "drizzle-orm";
import {
  CreateTaskBody,
  UpdateTaskBody,
  GetTaskParams,
  UpdateTaskParams,
  DeleteTaskParams,
  ListTasksQueryParams,
  ListTaskAttachmentsParams,
  DeleteTaskAttachmentParams,
} from "@workspace/api-zod";
import { logActivity } from "../lib/activity";
import { getRequesterId, requireAdmin, requireMember } from "../lib/rbac";
import multer from "multer";
import path from "path";
import fs from "fs";

const uploadsDir = path.join(process.cwd(), "uploads");
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
const upload = multer({ dest: uploadsDir, limits: { fileSize: 10 * 1024 * 1024 } });

const router: IRouter = Router();

async function getTaskWithDetails(taskId: number) {
  const [task] = await db.select().from(tasksTable).where(eq(tasksTable.id, taskId));
  if (!task) return null;

  const [proj] = await db.select({ title: projectsTable.title }).from(projectsTable).where(eq(projectsTable.id, task.projectId));
  const [assignee] = task.assigneeId
    ? await db.select({ name: membersTable.name, avatarColor: membersTable.avatarColor }).from(membersTable).where(eq(membersTable.id, task.assigneeId))
    : [null];
  const [countRow] = await db.select({ count: sql<number>`count(*)::int` }).from(taskAttachmentsTable).where(eq(taskAttachmentsTable.taskId, taskId));

  return {
    ...task,
    projectTitle: proj?.title ?? "",
    assigneeName: assignee?.name ?? null,
    assigneeColor: assignee?.avatarColor ?? null,
    attachmentCount: countRow?.count ?? 0,
  };
}

router.get("/tasks", async (req, res): Promise<void> => {
  const params = ListTasksQueryParams.safeParse(req.query);
  const conditions = [];
  const today = new Date().toISOString().split("T")[0];

  if (params.success) {
    if (params.data.projectId) conditions.push(eq(tasksTable.projectId, params.data.projectId));
    if (params.data.assigneeId) conditions.push(eq(tasksTable.assigneeId, params.data.assigneeId));
    if (params.data.status) conditions.push(eq(tasksTable.status, params.data.status));
    if (params.data.priority) conditions.push(eq(tasksTable.priority, params.data.priority));
    if (params.data.dueDateFrom) conditions.push(sql`${tasksTable.dueDate} >= ${params.data.dueDateFrom}`);
    if (params.data.dueDateTo) conditions.push(sql`${tasksTable.dueDate} <= ${params.data.dueDateTo}`);
  }

  const tasks = conditions.length > 0
    ? await db.select().from(tasksTable).where(and(...conditions)).orderBy(tasksTable.createdAt)
    : await db.select().from(tasksTable).orderBy(tasksTable.createdAt);

  const filtered = params.success && params.data.overdue
    ? tasks.filter((t) => t.dueDate && t.dueDate < today && t.status !== "done")
    : tasks;

  const result = await Promise.all(filtered.map((task) => getTaskWithDetails(task.id)));
  res.json(result.filter(Boolean));
});

router.post("/tasks", async (req, res): Promise<void> => {
  const isMember = await requireMember(getRequesterId(req), res);
  if (!isMember) return;

  const parsed = CreateTaskBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [settingRow] = await db.select({ value: appSettingsTable.value }).from(appSettingsTable).where(eq(appSettingsTable.key, "deadlineLockPolicy"));
  const policy = settingRow?.value ?? "on_assignment";

  const deadlineLocked =
    policy === "always" ? !!parsed.data.dueDate :
    policy === "never" ? false :
    !!parsed.data.assigneeId;

  const [task] = await db
    .insert(tasksTable)
    .values({ ...parsed.data, deadlineLocked })
    .returning();

  if (parsed.data.assigneeId) {
    const [notifySetting] = await db.select({ value: appSettingsTable.value }).from(appSettingsTable).where(eq(appSettingsTable.key, "notifyOnAssignment"));
    if (notifySetting?.value === "true") {
      const [assignee] = await db.select({ name: membersTable.name }).from(membersTable).where(eq(membersTable.id, parsed.data.assigneeId));
      await db.insert(notificationsTable).values({
        memberId: parsed.data.assigneeId,
        message: `You have been assigned to "${task.title}"`,
        type: "assignment",
        taskId: task.id,
        projectId: task.projectId,
        read: false,
      });
    }
  }

  const actorId = getRequesterId(req) ?? null;
  await logActivity({ action: "created task", entityType: "task", entityId: task.id, entityTitle: task.title, projectId: task.projectId, actorId });

  if (task.dueDate && task.assigneeId) {
    const [deadlineSetting] = await db.select({ value: appSettingsTable.value }).from(appSettingsTable).where(eq(appSettingsTable.key, "notifyOnDeadline"));
    if (deadlineSetting?.value === "true") {
      const daysUntilDue = Math.ceil((new Date(task.dueDate).getTime() - Date.now()) / 86400000);
      if (daysUntilDue <= 3) {
        await db.insert(notificationsTable).values({
          memberId: task.assigneeId,
          message: `Task "${task.title}" is due ${daysUntilDue <= 0 ? "today/overdue" : `in ${daysUntilDue} day(s)`}`,
          type: "deadline",
          taskId: task.id,
          projectId: task.projectId,
          read: false,
        });
      }
    }
  }

  const detail = await getTaskWithDetails(task.id);
  res.status(201).json(detail);
});

router.get("/tasks/:id", async (req, res): Promise<void> => {
  const params = GetTaskParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const detail = await getTaskWithDetails(params.data.id);
  if (!detail) {
    res.status(404).json({ error: "Task not found" });
    return;
  }

  res.json(detail);
});

router.patch("/tasks/:id", async (req, res): Promise<void> => {
  const requesterId = getRequesterId(req);
  const isMember = await requireMember(requesterId, res);
  if (!isMember) return;

  const params = UpdateTaskParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateTaskBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [existingTask] = await db.select().from(tasksTable).where(eq(tasksTable.id, params.data.id));
  if (!existingTask) {
    res.status(404).json({ error: "Task not found" });
    return;
  }

  const { requesterId: _bodyRequesterId, ...updates } = parsed.data;

  const [settingRow] = await db.select({ value: appSettingsTable.value }).from(appSettingsTable).where(eq(appSettingsTable.key, "deadlineLockPolicy"));
  const policy = settingRow?.value ?? "on_assignment";

  const isDueDateChanging = updates.dueDate !== undefined && updates.dueDate !== existingTask.dueDate;
  const effectiveLocked =
    policy === "never" ? false :
    policy === "always" ? isDueDateChanging :
    existingTask.deadlineLocked;

  if (isDueDateChanging && effectiveLocked) {
    if (requesterId) {
      const [requester] = await db.select({ role: membersTable.role }).from(membersTable).where(eq(membersTable.id, requesterId));
      if (requester?.role !== "admin") {
        res.status(403).json({ error: "Deadline is locked. Only admins can change it." });
        return;
      }
    } else {
      res.status(403).json({ error: "Deadline is locked. Only admins can change it." });
      return;
    }
  }

  const newAssigneeId = updates.assigneeId !== undefined ? updates.assigneeId : existingTask.assigneeId;
  const newDueDate = updates.dueDate !== undefined ? updates.dueDate : existingTask.dueDate;
  const deadlineLocked =
    policy === "always" ? !!newDueDate :
    policy === "never" ? false :
    !!(newAssigneeId) || existingTask.deadlineLocked;

  if (updates.assigneeId !== undefined && updates.assigneeId !== existingTask.assigneeId && updates.assigneeId) {
    const [notifySetting] = await db.select({ value: appSettingsTable.value }).from(appSettingsTable).where(eq(appSettingsTable.key, "notifyOnAssignment"));
    if (notifySetting?.value === "true") {
      await db.insert(notificationsTable).values({
        memberId: updates.assigneeId,
        message: `You have been assigned to "${existingTask.title}"`,
        type: "assignment",
        taskId: existingTask.id,
        projectId: existingTask.projectId,
        read: false,
      });
    }
  }

  if (updates.status && updates.status !== existingTask.status) {
    const [notifySetting] = await db.select({ value: appSettingsTable.value }).from(appSettingsTable).where(eq(appSettingsTable.key, "notifyOnStatusChange"));
    if (notifySetting?.value === "true" && existingTask.assigneeId) {
      await db.insert(notificationsTable).values({
        memberId: existingTask.assigneeId,
        message: `Task "${existingTask.title}" status changed to ${updates.status}`,
        type: "update",
        taskId: existingTask.id,
        projectId: existingTask.projectId,
        read: false,
      });
    }
    await logActivity({ action: `updated task status to ${updates.status}`, entityType: "task", entityId: existingTask.id, entityTitle: existingTask.title, projectId: existingTask.projectId, actorId: requesterId ?? null });
  }

  await db.update(tasksTable).set({ ...updates, deadlineLocked }).where(eq(tasksTable.id, params.data.id));

  const updatedTask = await getTaskWithDetails(params.data.id);

  if (updates.dueDate !== undefined && updates.dueDate !== existingTask.dueDate && updatedTask?.assigneeId) {
    const [deadlineSetting] = await db.select({ value: appSettingsTable.value }).from(appSettingsTable).where(eq(appSettingsTable.key, "notifyOnDeadline"));
    if (deadlineSetting?.value === "true" && updates.dueDate) {
      const daysUntilDue = Math.ceil((new Date(updates.dueDate).getTime() - Date.now()) / 86400000);
      if (daysUntilDue <= 3) {
        await db.insert(notificationsTable).values({
          memberId: updatedTask.assigneeId!,
          message: `Deadline updated for "${existingTask.title}" — due ${daysUntilDue <= 0 ? "today/overdue" : `in ${daysUntilDue} day(s)`}`,
          type: "deadline",
          taskId: existingTask.id,
          projectId: existingTask.projectId,
          read: false,
        });
      }
    }
  }

  res.json(updatedTask);
});

router.delete("/tasks/:id", async (req, res): Promise<void> => {
  const isAdmin = await requireAdmin(getRequesterId(req), res);
  if (!isAdmin) return;

  const params = DeleteTaskParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  await db.delete(tasksTable).where(eq(tasksTable.id, params.data.id));
  res.sendStatus(204);
});

router.post("/tasks/:id/attachments", upload.single("file"), async (req, res): Promise<void> => {
  const isMember = await requireMember(getRequesterId(req), res);
  if (!isMember) return;

  const id = parseInt(req.params["id"] as string, 10);
  if (!id) { res.status(400).json({ error: "Invalid task ID" }); return; }

  const [setting] = await db.select({ value: appSettingsTable.value }).from(appSettingsTable).where(eq(appSettingsTable.key, "fileAttachmentsEnabled"));
  if (setting?.value !== "true") {
    if (req.file) fs.unlinkSync(req.file.path);
    res.status(403).json({ error: "File attachments are disabled" });
    return;
  }

  if (!req.file) { res.status(400).json({ error: "No file uploaded" }); return; }

  const [attachment] = await db.insert(taskAttachmentsTable).values({
    taskId: id,
    filename: req.file.filename,
    originalName: req.file.originalname,
    mimeType: req.file.mimetype,
    size: req.file.size,
  }).returning();

  res.status(201).json(attachment);
});

router.get("/tasks/:id/attachments", async (req, res): Promise<void> => {
  const isMember = await requireMember(getRequesterId(req), res);
  if (!isMember) return;

  const params = ListTaskAttachmentsParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const attachments = await db
    .select()
    .from(taskAttachmentsTable)
    .where(eq(taskAttachmentsTable.taskId, params.data.id))
    .orderBy(taskAttachmentsTable.createdAt);

  res.json(attachments);
});

router.delete("/tasks/:id/attachments/:attachmentId", async (req, res): Promise<void> => {
  const isMember = await requireMember(getRequesterId(req), res);
  if (!isMember) return;

  const params = DeleteTaskAttachmentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  await db
    .delete(taskAttachmentsTable)
    .where(and(eq(taskAttachmentsTable.taskId, params.data.id), eq(taskAttachmentsTable.id, params.data.attachmentId)));

  res.sendStatus(204);
});

export default router;
