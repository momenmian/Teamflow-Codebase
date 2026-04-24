import { db, membersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import type { Request, Response } from "express";

export function getRequesterId(req: Request): number | undefined {
  const header = req.headers["x-requester-id"];
  const raw = Array.isArray(header) ? header[0] : (header as string | undefined);
  const fromHeader = parseInt(raw || "0", 10) || undefined;
  const fromQuery = parseInt(req.query["requesterId"] as string || "0", 10) || undefined;
  return fromHeader ?? fromQuery;
}

export async function requireAdmin(requesterId: number | undefined, res: Response): Promise<boolean> {
  if (!requesterId) {
    res.status(403).json({ error: "requesterId is required for this action" });
    return false;
  }
  const [r] = await db.select({ role: membersTable.role }).from(membersTable).where(eq(membersTable.id, requesterId));
  if (r?.role !== "admin") {
    res.status(403).json({ error: "Only admins can perform this action" });
    return false;
  }
  return true;
}

export async function requireMember(requesterId: number | undefined, res: Response): Promise<boolean> {
  if (!requesterId) {
    res.status(403).json({ error: "Authentication required — please log in" });
    return false;
  }
  const [r] = await db.select({ id: membersTable.id }).from(membersTable).where(eq(membersTable.id, requesterId));
  if (!r) {
    res.status(403).json({ error: "Invalid requester" });
    return false;
  }
  return true;
}
