import { Router, type IRouter } from "express";
import { db, appSettingsTable, membersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { UpdateSettingsBody } from "@workspace/api-zod";

const router: IRouter = Router();

function parseSettings(rows: { key: string; value: string }[]) {
  const map: Record<string, string> = {};
  for (const row of rows) map[row.key] = row.value;
  return {
    fileAttachmentsEnabled: map["fileAttachmentsEnabled"] === "true",
    notifyOnAssignment: map["notifyOnAssignment"] === "true",
    notifyOnDeadline: map["notifyOnDeadline"] === "true",
    notifyOnStatusChange: map["notifyOnStatusChange"] === "true",
    pollingIntervalSeconds: parseInt(map["pollingIntervalSeconds"] ?? "30", 10),
    deadlineLockPolicy: map["deadlineLockPolicy"] ?? "on_assignment",
    pdfWatermark: map["pdfWatermark"] ?? "",
    excelIncludeDescription: map["excelIncludeDescription"] === "true",
  };
}

router.get("/settings", async (_req, res): Promise<void> => {
  const rows = await db.select().from(appSettingsTable);
  res.json(parseSettings(rows));
});

router.put("/settings", async (req, res): Promise<void> => {
  const parsed = UpdateSettingsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { requesterId, ...settings } = parsed.data;

  if (!requesterId || requesterId <= 0) {
    res.status(403).json({ error: "requesterId is required to change settings" });
    return;
  }

  const [requester] = await db.select({ role: membersTable.role }).from(membersTable).where(eq(membersTable.id, requesterId));
  if (requester?.role !== "admin") {
    res.status(403).json({ error: "Only admins can change settings" });
    return;
  }

  const entries = Object.entries(settings).filter(([, v]) => v !== undefined);
  for (const [key, value] of entries) {
    const strValue = String(value);
    await db
      .insert(appSettingsTable)
      .values({ key, value: strValue })
      .onConflictDoUpdate({ target: appSettingsTable.key, set: { value: strValue } });
  }

  const rows = await db.select().from(appSettingsTable);
  res.json(parseSettings(rows));
});

export default router;
