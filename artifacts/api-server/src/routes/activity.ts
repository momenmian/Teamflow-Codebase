import { Router, type IRouter } from "express";
import { db, activityLogsTable, membersTable } from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import { ListActivityQueryParams } from "@workspace/api-zod";
import { and } from "drizzle-orm";

const router: IRouter = Router();

router.get("/activity", async (req, res): Promise<void> => {
  const params = ListActivityQueryParams.safeParse(req.query);
  const limit = (params.success && params.data.limit) ? params.data.limit : 50;

  let query = db.select().from(activityLogsTable);

  if (params.success && params.data.projectId) {
    const logs = await db
      .select()
      .from(activityLogsTable)
      .where(eq(activityLogsTable.projectId, params.data.projectId))
      .orderBy(sql`${activityLogsTable.createdAt} desc`)
      .limit(limit);

    const result = await Promise.all(
      logs.map(async (log) => {
        const [actor] = log.actorId
          ? await db.select({ name: membersTable.name, avatarColor: membersTable.avatarColor }).from(membersTable).where(eq(membersTable.id, log.actorId))
          : [null];
        return { ...log, actorName: actor?.name ?? null, actorColor: actor?.avatarColor ?? null };
      })
    );
    res.json(result);
    return;
  }

  const logs = await db
    .select()
    .from(activityLogsTable)
    .orderBy(sql`${activityLogsTable.createdAt} desc`)
    .limit(limit);

  const result = await Promise.all(
    logs.map(async (log) => {
      const [actor] = log.actorId
        ? await db.select({ name: membersTable.name, avatarColor: membersTable.avatarColor }).from(membersTable).where(eq(membersTable.id, log.actorId))
        : [null];
      return { ...log, actorName: actor?.name ?? null, actorColor: actor?.avatarColor ?? null };
    })
  );

  res.json(result);
});

export default router;
