import { db, activityLogsTable } from "@workspace/db";
import { notificationsTable } from "@workspace/db";
import type { InsertActivityLog } from "@workspace/db";

export async function logActivity(entry: Omit<InsertActivityLog, never>) {
  await db.insert(activityLogsTable).values(entry);
}

export async function createNotification(data: {
  memberId: number;
  message: string;
  type: string;
  taskId?: number | null;
  projectId?: number | null;
}) {
  await db.insert(notificationsTable).values({
    memberId: data.memberId,
    message: data.message,
    type: data.type,
    taskId: data.taskId ?? null,
    projectId: data.projectId ?? null,
    read: false,
  });
}
