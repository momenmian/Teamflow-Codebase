import { Router, type IRouter } from "express";
import { db, membersTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import { tasksTable } from "@workspace/db";
import { LoginBody } from "@workspace/api-zod";

const router: IRouter = Router();

router.post("/auth/login", async (req, res): Promise<void> => {
  const parsed = LoginBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { name, role } = parsed.data;

  let [member] = await db
    .select()
    .from(membersTable)
    .where(eq(membersTable.name, name))
    .limit(1);

  if (!member) {
    const colors = ["#6366f1", "#f59e0b", "#10b981", "#ef4444", "#8b5cf6", "#06b6d4", "#f97316", "#84cc16"];
    const color = colors[Math.floor(Math.random() * colors.length)];
    [member] = await db
      .insert(membersTable)
      .values({ name, role: role === "admin" ? "admin" : "member", avatarColor: color })
      .returning();
  }

  const activeTaskCountResult = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(tasksTable)
    .where(eq(tasksTable.assigneeId, member.id));

  const activeTaskCount = activeTaskCountResult[0]?.count ?? 0;

  res.json({ ...member, activeTaskCount, teamId: null, teamName: null });
});

export default router;
