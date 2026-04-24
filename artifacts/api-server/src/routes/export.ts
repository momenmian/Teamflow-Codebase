import { Router, type IRouter } from "express";
import { db, tasksTable, projectsTable, membersTable, teamsTable, appSettingsTable } from "@workspace/db";
import { eq, sql, and } from "drizzle-orm";
import {
  ExportTasksExcelQueryParams,
  ExportProjectsPdfQueryParams,
  ExportDashboardPdfQueryParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/export/tasks/excel", async (req, res): Promise<void> => {
  const params = ExportTasksExcelQueryParams.safeParse(req.query);

  const conditions = [];
  if (params.success && params.data.projectId) conditions.push(eq(tasksTable.projectId, params.data.projectId));
  if (params.success && params.data.memberId) conditions.push(eq(tasksTable.assigneeId, params.data.memberId));

  const tasks = conditions.length > 0
    ? await db.select().from(tasksTable).where(and(...conditions)).orderBy(tasksTable.createdAt)
    : await db.select().from(tasksTable).orderBy(tasksTable.createdAt);

  const cols = params.success ? params.data : {
    includeDescription: true, includeTeam: true, includeAssignee: true,
    includeDueDate: true, includeLabels: true, includeDeadlineLocked: true, includeCreatedAt: true,
  };

  const taskDetails = await Promise.all(
    tasks.map(async (task) => {
      const [proj] = await db.select({ title: projectsTable.title, teamId: projectsTable.teamId }).from(projectsTable).where(eq(projectsTable.id, task.projectId));
      const [assignee] = task.assigneeId
        ? await db.select({ name: membersTable.name }).from(membersTable).where(eq(membersTable.id, task.assigneeId))
        : [null];
      const [team] = proj?.teamId
        ? await db.select({ name: teamsTable.name }).from(teamsTable).where(eq(teamsTable.id, proj.teamId))
        : [null];
      return {
        title: task.title,
        description: task.description ?? "",
        project: proj?.title ?? "",
        team: team?.name ?? "",
        status: task.status,
        priority: task.priority,
        assignee: assignee?.name ?? "",
        dueDate: task.dueDate ?? "",
        deadlineLocked: task.deadlineLocked ? "Yes" : "No",
        labels: (task.labels ?? []).join(", "),
        createdAt: new Date(task.createdAt).toLocaleDateString(),
      };
    })
  );

  const XLSX = await import("xlsx");
  const rows = taskDetails.map((t) => {
    const row: Record<string, string> = { "Title": t.title, "Project": t.project, "Status": t.status, "Priority": t.priority };
    if (cols.includeDescription) row["Description"] = t.description;
    if (cols.includeTeam) row["Team"] = t.team;
    if (cols.includeAssignee) row["Assignee"] = t.assignee;
    if (cols.includeDueDate) row["Due Date"] = t.dueDate;
    if (cols.includeDeadlineLocked) row["Deadline Locked"] = t.deadlineLocked;
    if (cols.includeLabels) row["Labels"] = t.labels;
    if (cols.includeCreatedAt) row["Created At"] = t.createdAt;
    return row;
  });

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Tasks");
  const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

  res.setHeader("Content-Disposition", "attachment; filename=tasks.xlsx");
  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.send(buffer);
});

router.get("/export/projects/pdf", async (req, res): Promise<void> => {
  const params = ExportProjectsPdfQueryParams.safeParse(req.query);

  const [watermarkSetting] = await db.select({ value: appSettingsTable.value }).from(appSettingsTable).where(eq(appSettingsTable.key, "pdfWatermark"));
  const watermark = watermarkSetting?.value ?? "TeamFlow";

  let projects = await db.select().from(projectsTable);
  if (params.success && params.data.projectId) {
    projects = projects.filter((p) => p.id === params.data.projectId);
  }

  const today = new Date().toISOString().split("T")[0];

  const projectDetails = await Promise.all(
    projects.map(async (project) => {
      const tasks = await db.select().from(tasksTable).where(eq(tasksTable.projectId, project.id));
      const [team] = project.teamId
        ? await db.select({ name: teamsTable.name }).from(teamsTable).where(eq(teamsTable.id, project.teamId))
        : [null];
      return {
        ...project,
        teamName: team?.name ?? "No Team",
        tasks,
        taskCount: tasks.length,
        doneTasks: tasks.filter((t) => t.status === "done").length,
        overdueTasks: tasks.filter((t) => t.dueDate && t.dueDate < today && t.status !== "done").length,
        progress: tasks.length > 0 ? Math.round((tasks.filter((t) => t.status === "done").length / tasks.length) * 100) : 0,
      };
    })
  );

  const PDFDocument = (await import("pdfkit")).default;
  const doc = new PDFDocument({ margin: 50 });
  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));

  doc.on("end", () => {
    const pdfBuffer = Buffer.concat(chunks);
    res.setHeader("Content-Disposition", "attachment; filename=project-report.pdf");
    res.setHeader("Content-Type", "application/pdf");
    res.send(pdfBuffer);
  });

  doc.fontSize(24).font("Helvetica-Bold").text("Project Report", { align: "center" });
  doc.fontSize(10).font("Helvetica").text(`Generated on ${new Date().toLocaleDateString()} — ${watermark}`, { align: "center" });
  doc.moveDown(2);

  for (const project of projectDetails) {
    doc.fontSize(16).font("Helvetica-Bold").text(project.title);
    doc.fontSize(10).font("Helvetica").text(`Status: ${project.status} | Priority: ${project.priority} | Team: ${project.teamName}`);
    doc.text(`Progress: ${project.progress}% | Tasks: ${project.taskCount} total, ${project.doneTasks} done, ${project.overdueTasks} overdue`);
    if (project.description) {
      doc.moveDown(0.5).text(project.description);
    }
    doc.moveDown();

    if (project.tasks.length > 0) {
      doc.fontSize(12).font("Helvetica-Bold").text("Tasks:");
      for (const task of project.tasks) {
        doc.fontSize(10).font("Helvetica").text(`  • [${task.status}] ${task.title} — ${task.priority} priority${task.dueDate ? `, due ${task.dueDate}` : ""}`);
      }
    }

    doc.moveDown(2);
  }

  doc.end();
});

router.get("/export/dashboard/pdf", async (req, res): Promise<void> => {
  const params = ExportDashboardPdfQueryParams.safeParse(req.query);

  if (params.success && params.data.memberId) {
    const [requester] = await db.select({ role: membersTable.role }).from(membersTable).where(eq(membersTable.id, params.data.memberId));
    if (requester?.role !== "admin") {
      res.status(403).json({ error: "Only admins can export the dashboard report" });
      return;
    }
  }

  const [watermarkSetting] = await db.select({ value: appSettingsTable.value }).from(appSettingsTable).where(eq(appSettingsTable.key, "pdfWatermark"));
  const watermark = watermarkSetting?.value ?? "TeamFlow";

  const today = new Date().toISOString().split("T")[0];
  const allProjects = await db.select().from(projectsTable);
  const allTasks = await db.select().from(tasksTable);
  const allMembers = await db.select().from(membersTable);
  const allTeams = await db.select().from(teamsTable);

  const PDFDocument = (await import("pdfkit")).default;
  const doc = new PDFDocument({ margin: 50 });
  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));
  doc.on("end", () => {
    const pdfBuffer = Buffer.concat(chunks);
    res.setHeader("Content-Disposition", "attachment; filename=dashboard-report.pdf");
    res.setHeader("Content-Type", "application/pdf");
    res.send(pdfBuffer);
  });

  doc.fontSize(28).font("Helvetica-Bold").text("TeamFlow Dashboard Report", { align: "center" });
  doc.fontSize(10).font("Helvetica").text(`Generated on ${new Date().toLocaleDateString()} — ${watermark}`, { align: "center" });
  doc.moveDown(2);

  doc.fontSize(18).font("Helvetica-Bold").text("Summary");
  doc.moveDown(0.5);
  doc.fontSize(11).font("Helvetica");
  doc.text(`Total Projects: ${allProjects.length}`);
  doc.text(`Active Projects: ${allProjects.filter((p) => p.status === "active").length}`);
  doc.text(`Total Tasks: ${allTasks.length}`);
  doc.text(`Completed Tasks: ${allTasks.filter((t) => t.status === "done").length}`);
  doc.text(`In Progress: ${allTasks.filter((t) => t.status === "in-progress").length}`);
  doc.text(`Overdue Tasks: ${allTasks.filter((t) => t.dueDate && t.dueDate < today && t.status !== "done").length}`);
  doc.text(`Team Members: ${allMembers.length}`);
  doc.moveDown(2);

  doc.fontSize(18).font("Helvetica-Bold").text("Projects Overview");
  doc.moveDown(0.5);
  for (const project of allProjects) {
    const tasks = allTasks.filter((t) => t.projectId === project.id);
    const doneTasks = tasks.filter((t) => t.status === "done").length;
    const progress = tasks.length > 0 ? Math.round((doneTasks / tasks.length) * 100) : 0;
    doc.fontSize(11).font("Helvetica-Bold").text(project.title);
    doc.fontSize(10).font("Helvetica").text(`  Status: ${project.status} | Priority: ${project.priority} | Progress: ${progress}% | Tasks: ${tasks.length}`);
  }
  doc.moveDown(2);

  doc.fontSize(18).font("Helvetica-Bold").text("Teams & Workload");
  doc.moveDown(0.5);
  for (const team of allTeams) {
    const teamProjects = allProjects.filter((p) => p.teamId === team.id);
    const teamTasks = allTasks.filter((t) => teamProjects.some((p) => p.id === t.projectId));
    const overdueTasks = teamTasks.filter((t) => t.dueDate && t.dueDate < today && t.status !== "done").length;
    const doneTasks = teamTasks.filter((t) => t.status === "done").length;
    const progress = teamTasks.length > 0 ? Math.round((doneTasks / teamTasks.length) * 100) : 0;
    doc.fontSize(11).font("Helvetica-Bold").text(`${team.name}`);
    doc.fontSize(10).font("Helvetica").text(`  Projects: ${teamProjects.length} | Tasks: ${teamTasks.length} | Done: ${doneTasks} | Overdue: ${overdueTasks} | Progress: ${progress}%`);
  }

  doc.end();
});

export default router;
