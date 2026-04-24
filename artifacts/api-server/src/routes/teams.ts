import { Router, type IRouter } from "express";
import { db, teamsTable, teamMembersTable, membersTable, tasksTable } from "@workspace/db";
import { eq, sql, and, ne } from "drizzle-orm";
import {
  CreateTeamBody,
  UpdateTeamBody,
  GetTeamParams,
  UpdateTeamParams,
  DeleteTeamParams,
  AddTeamMemberParams,
  AddTeamMemberBody,
  RemoveTeamMemberParams,
} from "@workspace/api-zod";

import { getRequesterId, requireAdmin } from "../lib/rbac";

const router: IRouter = Router();

async function getTeamWithDetails(teamId: number) {
  const [team] = await db.select().from(teamsTable).where(eq(teamsTable.id, teamId));
  if (!team) return null;

  const memberRows = await db
    .select({
      id: membersTable.id,
      name: membersTable.name,
      email: membersTable.email,
      role: membersTable.role,
      avatarColor: membersTable.avatarColor,
      createdAt: membersTable.createdAt,
      updatedAt: membersTable.updatedAt,
    })
    .from(teamMembersTable)
    .leftJoin(membersTable, eq(teamMembersTable.memberId, membersTable.id))
    .where(eq(teamMembersTable.teamId, teamId));

  const members = await Promise.all(
    memberRows
      .filter((m) => m.id !== null)
      .map(async (m) => {
        const [countRow] = await db
          .select({ count: sql<number>`count(*)::int` })
          .from(tasksTable)
          .where(and(eq(tasksTable.assigneeId, m.id!), ne(tasksTable.status, "done")));
        return { ...m, teamId: teamId, teamName: team.name, activeTaskCount: countRow?.count ?? 0 };
      })
  );

  return { ...team, memberCount: members.length, members };
}

router.get("/teams", async (_req, res): Promise<void> => {
  const teams = await db.select().from(teamsTable).orderBy(teamsTable.name);
  const result = await Promise.all(teams.map((t) => getTeamWithDetails(t.id)));
  res.json(result.filter(Boolean));
});

router.post("/teams", async (req, res): Promise<void> => {
  const isAdmin = await requireAdmin(getRequesterId(req), res);
  if (!isAdmin) return;

  const parsed = CreateTeamBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [team] = await db.insert(teamsTable).values(parsed.data).returning();
  const detail = await getTeamWithDetails(team.id);
  res.status(201).json(detail);
});

router.get("/teams/:id", async (req, res): Promise<void> => {
  const params = GetTeamParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const detail = await getTeamWithDetails(params.data.id);
  if (!detail) {
    res.status(404).json({ error: "Team not found" });
    return;
  }

  res.json(detail);
});

router.patch("/teams/:id", async (req, res): Promise<void> => {
  const isAdmin = await requireAdmin(getRequesterId(req), res);
  if (!isAdmin) return;

  const params = UpdateTeamParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateTeamBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  await db.update(teamsTable).set(parsed.data).where(eq(teamsTable.id, params.data.id));
  const detail = await getTeamWithDetails(params.data.id);
  if (!detail) {
    res.status(404).json({ error: "Team not found" });
    return;
  }

  res.json(detail);
});

router.delete("/teams/:id", async (req, res): Promise<void> => {
  const isAdmin = await requireAdmin(getRequesterId(req), res);
  if (!isAdmin) return;

  const params = DeleteTeamParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  await db.delete(teamsTable).where(eq(teamsTable.id, params.data.id));
  res.sendStatus(204);
});

router.post("/teams/:id/members", async (req, res): Promise<void> => {
  const isAdmin = await requireAdmin(getRequesterId(req), res);
  if (!isAdmin) return;

  const params = AddTeamMemberParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = AddTeamMemberBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  await db
    .insert(teamMembersTable)
    .values({ teamId: params.data.id, memberId: parsed.data.memberId })
    .onConflictDoNothing();

  const detail = await getTeamWithDetails(params.data.id);
  res.json(detail);
});

router.delete("/teams/:id/members/:memberId", async (req, res): Promise<void> => {
  const isAdmin = await requireAdmin(getRequesterId(req), res);
  if (!isAdmin) return;

  const params = RemoveTeamMemberParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  await db
    .delete(teamMembersTable)
    .where(and(eq(teamMembersTable.teamId, params.data.id), eq(teamMembersTable.memberId, params.data.memberId)));

  const detail = await getTeamWithDetails(params.data.id);
  res.json(detail);
});

export default router;
