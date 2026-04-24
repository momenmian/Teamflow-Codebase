import { Router, type IRouter } from "express";
import { db, membersTable, tasksTable, teamMembersTable, teamsTable } from "@workspace/db";
import { eq, sql, and, ne } from "drizzle-orm";
import {
  CreateMemberBody,
  UpdateMemberBody,
  GetMemberParams,
  UpdateMemberParams,
  DeleteMemberParams,
  GetMemberTasksParams,
  GetMemberTasksQueryParams,
  ListMembersQueryParams,
} from "@workspace/api-zod";
import { requireAdmin } from "../lib/rbac";

const router: IRouter = Router();

async function getMemberWithDetails(memberId: number) {
  const [member] = await db.select().from(membersTable).where(eq(membersTable.id, memberId));
  if (!member) return null;

  const [teamRow] = await db
    .select({ teamId: teamMembersTable.teamId, teamName: teamsTable.name })
    .from(teamMembersTable)
    .leftJoin(teamsTable, eq(teamMembersTable.teamId, teamsTable.id))
    .where(eq(teamMembersTable.memberId, memberId))
    .limit(1);

  const [countRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(tasksTable)
    .where(and(eq(tasksTable.assigneeId, memberId), ne(tasksTable.status, "done")));

  return {
    ...member,
    teamId: teamRow?.teamId ?? null,
    teamName: teamRow?.teamName ?? null,
    activeTaskCount: countRow?.count ?? 0,
  };
}

router.get("/members", async (req, res): Promise<void> => {
  const params = ListMembersQueryParams.safeParse(req.query);
  const members = await db.select().from(membersTable).orderBy(membersTable.name);

  const result = await Promise.all(members.map((m) => getMemberWithDetails(m.id)));
  const filtered = params.success && params.data.teamId
    ? result.filter((m) => m?.teamId === params.data.teamId)
    : result;

  res.json(filtered.filter(Boolean));
});

router.post("/members", async (req, res): Promise<void> => {
  const parsed = CreateMemberBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { teamId, requesterId, ...rest } = parsed.data;

  const isAdmin = await requireAdmin(requesterId, res);
  if (!isAdmin) return;

  const [member] = await db.insert(membersTable).values(rest).returning();

  if (teamId) {
    await db.insert(teamMembersTable).values({ teamId, memberId: member.id });
  }

  const detail = await getMemberWithDetails(member.id);
  res.status(201).json(detail);
});

router.get("/members/:id", async (req, res): Promise<void> => {
  const params = GetMemberParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const detail = await getMemberWithDetails(params.data.id);
  if (!detail) {
    res.status(404).json({ error: "Member not found" });
    return;
  }

  res.json(detail);
});

router.patch("/members/:id", async (req, res): Promise<void> => {
  const params = UpdateMemberParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateMemberBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { teamId, requesterId, ...memberFields } = parsed.data;

  const isAdmin = await requireAdmin(requesterId, res);
  if (!isAdmin) return;

  if (Object.keys(memberFields).length > 0) {
    await db.update(membersTable).set(memberFields).where(eq(membersTable.id, params.data.id));
  }

  if (teamId !== undefined) {
    await db.delete(teamMembersTable).where(eq(teamMembersTable.memberId, params.data.id));
    if (teamId !== null) {
      await db.insert(teamMembersTable).values({ teamId, memberId: params.data.id });
    }
  }

  const detail = await getMemberWithDetails(params.data.id);
  if (!detail) {
    res.status(404).json({ error: "Member not found" });
    return;
  }

  res.json(detail);
});

router.delete("/members/:id", async (req, res): Promise<void> => {
  const params = DeleteMemberParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const queryId = parseInt(req.query.requesterId as string || "0", 10) || undefined;
  const headerId = parseInt(req.headers["x-requester-id"] as string || "0", 10) || undefined;
  const requesterId = queryId ?? headerId;

  const isAdmin = await requireAdmin(requesterId, res);
  if (!isAdmin) return;

  await db.delete(membersTable).where(eq(membersTable.id, params.data.id));
  res.sendStatus(204);
});

router.get("/members/:id/tasks", async (req, res): Promise<void> => {
  const pathParams = GetMemberTasksParams.safeParse(req.params);
  const queryParams = GetMemberTasksQueryParams.safeParse(req.query);
  if (!pathParams.success) {
    res.status(400).json({ error: pathParams.error.message });
    return;
  }

  const conditions = [eq(tasksTable.assigneeId, pathParams.data.id)];
  if (queryParams.success && queryParams.data.status) {
    conditions.push(eq(tasksTable.status, queryParams.data.status));
  }

  const tasks = await db.select().from(tasksTable).where(and(...conditions)).orderBy(tasksTable.createdAt);

  const { projectsTable, membersTable: members } = await import("@workspace/db");
  const result = await Promise.all(
    tasks.map(async (task) => {
      const [proj] = await db.select({ title: projectsTable.title }).from(projectsTable).where(eq(projectsTable.id, task.projectId));
      const [assignee] = task.assigneeId
        ? await db.select({ name: members.name, avatarColor: members.avatarColor }).from(members).where(eq(members.id, task.assigneeId))
        : [null];
      const attCount = await db.select({ count: sql<number>`count(*)::int` }).from((await import("@workspace/db")).taskAttachmentsTable).where(eq((await import("@workspace/db")).taskAttachmentsTable.taskId, task.id));
      return {
        ...task,
        projectTitle: proj?.title ?? "",
        assigneeName: assignee?.name ?? null,
        assigneeColor: assignee?.avatarColor ?? null,
        attachmentCount: attCount[0]?.count ?? 0,
      };
    })
  );

  res.json(result);
});

export default router;
