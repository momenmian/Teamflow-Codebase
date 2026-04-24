import { useState, useRef } from "react";
import { Download, Plus, MoreHorizontal, Pencil, Trash2, Lock, Paperclip, X, LayoutList, LayoutGrid } from "lucide-react";
import {
  useListTasks, useCreateTask, useUpdateTask, useDeleteTask,
  useListProjects, useListMembers,
  useGetSettings,
  useListTaskAttachments, useUploadTaskAttachment, useDeleteTaskAttachment,
  getListTasksQueryKey, getListProjectsQueryKey, getListMembersQueryKey, getGetSettingsQueryKey,
  getListTaskAttachmentsQueryKey,
} from "@workspace/api-client-react";
import type { ListTasksQueryResult } from "@workspace/api-client-react";
type ListTasksResponseItem = ListTasksQueryResult[number];
import { useCurrentMember } from "@/hooks/use-current-member";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator, DropdownMenuCheckboxItem, DropdownMenuLabel } from "@/components/ui/dropdown-menu";
import { StatusBadge, PriorityBadge } from "@/components/status-badge";
import { MemberAvatar } from "@/components/member-avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { formatDate, isOverdue } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import { KanbanBoard } from "@/components/kanban-board";
import type { KanbanTask } from "@/components/kanban-board";

interface TaskFormData { title: string; description: string; status: string; priority: string; projectId: number | null; assigneeId: number | null; dueDate: string; labels: string; }
const defaultForm: TaskFormData = { title: "", description: "", status: "todo", priority: "medium", projectId: null, assigneeId: null, dueDate: "", labels: "" };

export default function TasksPage() {
  const { member, isAdmin } = useCurrentMember();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [viewMode, setViewMode] = useState<"list" | "board">("list");
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [assigneeFilter, setAssigneeFilter] = useState("");
  const [projectFilter, setProjectFilter] = useState("");
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [dueDateFrom, setDueDateFrom] = useState("");
  const [dueDateTo, setDueDateTo] = useState("");
  const [excelCols, setExcelCols] = useState({ description: true, team: true, assignee: true, dueDate: true, labels: true, deadlineLocked: true, createdAt: true });
  const [showModal, setShowModal] = useState(false);
  const [editTask, setEditTask] = useState<ListTasksResponseItem | null>(null);
  const [form, setForm] = useState<TaskFormData>(defaultForm);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: settings } = useGetSettings({ query: { queryKey: getGetSettingsQueryKey() } });
  const pollingInterval = settings ? settings.pollingIntervalSeconds * 1000 : 30000;
  const { data: tasks } = useListTasks({}, { query: { queryKey: getListTasksQueryKey(), refetchInterval: pollingInterval } });
  const { data: projects } = useListProjects({}, { query: { queryKey: getListProjectsQueryKey(), refetchInterval: pollingInterval } });
  const { data: members } = useListMembers({}, { query: { queryKey: getListMembersQueryKey() } });

  const createTask = useCreateTask({ mutation: { onSuccess: () => { queryClient.invalidateQueries({ queryKey: getListTasksQueryKey() }); setShowModal(false); setForm(defaultForm); toast({ title: "Task created" }); } } });
  const updateTask = useUpdateTask({ mutation: { onSuccess: () => { queryClient.invalidateQueries({ queryKey: getListTasksQueryKey() }); setShowModal(false); setEditTask(null); toast({ title: "Task updated" }); } } });
  const deleteTask = useDeleteTask({ mutation: { onSuccess: () => { queryClient.invalidateQueries({ queryKey: getListTasksQueryKey() }); toast({ title: "Task deleted" }); } } });

  const attachmentsEnabled = settings?.fileAttachmentsEnabled === true;
  const { data: attachments, refetch: refetchAttachments } = useListTaskAttachments(editTask?.id ?? 0, {
    query: { queryKey: getListTaskAttachmentsQueryKey(editTask?.id ?? 0), enabled: !!editTask && attachmentsEnabled },
  });
  const uploadAttachment = useUploadTaskAttachment({
    mutation: {
      onSuccess: () => { refetchAttachments(); toast({ title: "File uploaded" }); },
      onError: () => toast({ title: "Upload failed", variant: "destructive" }),
    },
  });
  const deleteAttachment = useDeleteTaskAttachment({
    mutation: {
      onSuccess: () => { refetchAttachments(); toast({ title: "Attachment deleted" }); },
    },
  });

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !editTask) return;
    uploadAttachment.mutate({ id: editTask.id, file });
    e.target.value = "";
  }

  const today = new Date().toISOString().split("T")[0];
  const filtered = (tasks ?? []).filter((t) => {
    if (statusFilter && statusFilter !== "all" && t.status !== statusFilter) return false;
    if (priorityFilter && priorityFilter !== "all" && t.priority !== priorityFilter) return false;
    if (assigneeFilter && assigneeFilter !== "all" && t.assigneeId?.toString() !== assigneeFilter) return false;
    if (projectFilter && projectFilter !== "all" && t.projectId?.toString() !== projectFilter) return false;
    if (overdueOnly && !(t.dueDate && t.dueDate < today && t.status !== "done")) return false;
    if (dueDateFrom && !(t.dueDate && t.dueDate >= dueDateFrom)) return false;
    if (dueDateTo && !(t.dueDate && t.dueDate <= dueDateTo)) return false;
    return true;
  });

  const openCreate = () => { setForm(defaultForm); setEditTask(null); setShowModal(true); };
  const openEdit = (t: ListTasksResponseItem | KanbanTask) => {
    const task = "description" in t ? t : (tasks ?? []).find((x) => x.id === t.id);
    if (!task) return;
    setForm({ title: task.title, description: task.description ?? "", status: task.status, priority: task.priority, projectId: task.projectId, assigneeId: task.assigneeId ?? null, dueDate: task.dueDate ?? "", labels: (task.labels ?? []).join(", ") });
    setEditTask(task);
    setShowModal(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.projectId) { toast({ title: "Select a project", variant: "destructive" }); return; }
    const data = { title: form.title, description: form.description || undefined, projectId: form.projectId, status: form.status, priority: form.priority, assigneeId: form.assigneeId ?? undefined, dueDate: form.dueDate || undefined, labels: form.labels ? form.labels.split(",").map((l) => l.trim()).filter(Boolean) : [], requesterId: member?.id };
    if (editTask) { updateTask.mutate({ id: editTask.id, data }); }
    else { createTask.mutate({ data }); }
  };

  function handleStatusChange(taskId: number, newStatus: string) {
    const task = (tasks ?? []).find((t) => t.id === taskId);
    if (!task) return;
    updateTask.mutate({
      id: taskId,
      data: {
        title: task.title,
        status: newStatus,
        priority: task.priority,
        requesterId: member?.id,
      },
    });
  }

  function handleDeleteTask(t: KanbanTask) {
    deleteTask.mutate({ id: t.id });
  }

  const exportParams = new URLSearchParams();
  if (statusFilter && statusFilter !== "all") exportParams.set("status", statusFilter);
  exportParams.set("includeDescription", String(excelCols.description));
  exportParams.set("includeTeam", String(excelCols.team));
  exportParams.set("includeAssignee", String(excelCols.assignee));
  exportParams.set("includeDueDate", String(excelCols.dueDate));
  exportParams.set("includeLabels", String(excelCols.labels));
  exportParams.set("includeDeadlineLocked", String(excelCols.deadlineLocked));
  exportParams.set("includeCreatedAt", String(excelCols.createdAt));
  const exportUrl = `/api/export/tasks/excel?${exportParams.toString()}`;

  if (!tasks) return <div className="p-6 space-y-2">{[...Array(8)].map((_, i) => <Skeleton key={i} className="h-12" />)}</div>;

  return (
    <div className="p-4 md:p-6 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">Tasks</h1>
          <p className="text-sm text-muted-foreground">{filtered.length} task{filtered.length !== 1 ? "s" : ""}</p>
        </div>
        <div className="flex items-center gap-2">
          {/* View toggle */}
          <div className="flex items-center rounded-md border border-border overflow-hidden">
            <button
              onClick={() => setViewMode("list")}
              className={cn("p-1.5 transition-colors", viewMode === "list" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted")}
              title="List view"
              data-testid="view-list"
            >
              <LayoutList className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setViewMode("board")}
              className={cn("p-1.5 transition-colors", viewMode === "board" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted")}
              title="Board view"
              data-testid="view-board"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="h-8 text-xs" data-testid="button-excel-columns">Columns</Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuLabel className="text-xs">Excel Columns</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {([["description","Description"],["team","Team"],["assignee","Assignee"],["dueDate","Due Date"],["labels","Labels"],["deadlineLocked","Deadline Locked"],["createdAt","Created At"]] as [keyof typeof excelCols, string][]).map(([key, label]) => (
                <DropdownMenuCheckboxItem key={key} checked={excelCols[key]} onCheckedChange={(v) => setExcelCols({ ...excelCols, [key]: v })} className="text-xs">{label}</DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <a href={exportUrl} download data-testid="button-export-excel">
            <Button variant="outline" size="sm" className="h-8 text-xs"><Download className="w-3.5 h-3.5 mr-1.5" /> Excel</Button>
          </a>
          <Button size="sm" onClick={openCreate} className="h-8 text-xs" data-testid="button-create-task">
            <Plus className="w-3.5 h-3.5 mr-1.5" /> New Task
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-2 flex-wrap items-center">
        {viewMode === "list" && (
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="h-7 w-32 text-xs"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="todo">To Do</SelectItem>
              <SelectItem value="in-progress">In Progress</SelectItem>
              <SelectItem value="in-review">In Review</SelectItem>
              <SelectItem value="done">Done</SelectItem>
              <SelectItem value="blocked">Blocked</SelectItem>
            </SelectContent>
          </Select>
        )}
        <Select value={priorityFilter} onValueChange={setPriorityFilter}>
          <SelectTrigger className="h-7 w-32 text-xs"><SelectValue placeholder="Priority" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All priorities</SelectItem>
            <SelectItem value="low">Low</SelectItem>
            <SelectItem value="medium">Medium</SelectItem>
            <SelectItem value="high">High</SelectItem>
            <SelectItem value="critical">Critical</SelectItem>
          </SelectContent>
        </Select>
        <Select value={projectFilter} onValueChange={setProjectFilter}>
          <SelectTrigger className="h-7 w-36 text-xs"><SelectValue placeholder="Project" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All projects</SelectItem>
            {(projects ?? []).map((p) => <SelectItem key={p.id} value={p.id.toString()}>{p.title}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={assigneeFilter} onValueChange={setAssigneeFilter}>
          <SelectTrigger className="h-7 w-36 text-xs"><SelectValue placeholder="Assignee" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All assignees</SelectItem>
            {(members ?? []).map((m) => <SelectItem key={m.id} value={m.id.toString()}>{m.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <button
          onClick={() => setOverdueOnly(!overdueOnly)}
          className={cn("px-2.5 py-1 rounded text-xs font-medium border transition-colors", overdueOnly ? "bg-destructive/10 text-destructive border-destructive/20" : "bg-background border-border text-muted-foreground hover:bg-muted")}
          data-testid="filter-overdue"
        >
          Overdue only
        </button>
        <input
          type="date"
          value={dueDateFrom}
          onChange={(e) => setDueDateFrom(e.target.value)}
          className="h-7 px-2 rounded border border-border bg-background text-xs text-muted-foreground"
          title="Due date from"
          data-testid="filter-due-from"
        />
        <span className="text-xs text-muted-foreground">–</span>
        <input
          type="date"
          value={dueDateTo}
          onChange={(e) => setDueDateTo(e.target.value)}
          className="h-7 px-2 rounded border border-border bg-background text-xs text-muted-foreground"
          title="Due date to"
          data-testid="filter-due-to"
        />
      </div>

      {/* Board view */}
      {viewMode === "board" && (
        <KanbanBoard
          tasks={(tasks ?? []).filter((t) => {
            if (priorityFilter && priorityFilter !== "all" && t.priority !== priorityFilter) return false;
            if (assigneeFilter && assigneeFilter !== "all" && t.assigneeId?.toString() !== assigneeFilter) return false;
            if (projectFilter && projectFilter !== "all" && t.projectId?.toString() !== projectFilter) return false;
            if (overdueOnly && !(t.dueDate && t.dueDate < today && t.status !== "done")) return false;
            if (dueDateFrom && !(t.dueDate && t.dueDate >= dueDateFrom)) return false;
            if (dueDateTo && !(t.dueDate && t.dueDate <= dueDateTo)) return false;
            return true;
          })}
          onStatusChange={handleStatusChange}
          onEdit={openEdit}
          onDelete={handleDeleteTask}
          showProject
        />
      )}

      {/* List view */}
      {viewMode === "list" && (
        <div className="space-y-1.5">
          {filtered.map((task) => (
            <Card key={task.id} className="group" data-testid={`task-row-${task.id}`}>
              <CardContent className="p-3">
                <div className="flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-medium truncate">{task.title}</span>
                      {task.deadlineLocked && <Lock className="w-3 h-3 text-muted-foreground flex-shrink-0" aria-label="Deadline locked" />}
                    </div>
                    <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                      <StatusBadge value={task.status} />
                      <PriorityBadge value={task.priority} />
                      <span className="text-[10px] text-muted-foreground">{task.projectTitle}</span>
                      {task.dueDate && (
                        <span className={cn("text-[10px]", isOverdue(task.dueDate, task.status) ? "text-destructive font-medium" : "text-muted-foreground")}>
                          {formatDate(task.dueDate)}
                        </span>
                      )}
                    </div>
                  </div>
                  {task.assigneeName && <MemberAvatar name={task.assigneeName} color={task.assigneeColor} size="xs" />}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button data-testid={`task-menu-${task.id}`} className="p-1 rounded hover:bg-muted text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                        <MoreHorizontal className="w-3.5 h-3.5" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => openEdit(task)}><Pencil className="w-3.5 h-3.5 mr-2" /> Edit</DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => deleteTask.mutate({ id: task.id })}>
                        <Trash2 className="w-3.5 h-3.5 mr-2" /> Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </CardContent>
            </Card>
          ))}
          {filtered.length === 0 && (
            <div className="text-center py-10 text-sm text-muted-foreground">No tasks match the current filters.</div>
          )}
        </div>
      )}

      {/* Task modal */}
      <Dialog open={showModal} onOpenChange={(o) => { setShowModal(o); if (!o) setEditTask(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{editTask ? "Edit Task" : "New Task"}</DialogTitle></DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-3" data-testid="task-form">
            <div className="space-y-1">
              <Label className="text-xs">Title</Label>
              <Input data-testid="input-task-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Task title" required className="h-8 text-sm" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Project</Label>
              <Select value={form.projectId?.toString() ?? ""} onValueChange={(v) => setForm({ ...form, projectId: v ? parseInt(v) : null })}>
                <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select project" /></SelectTrigger>
                <SelectContent>
                  {(projects ?? []).map((p) => <SelectItem key={p.id} value={p.id.toString()}>{p.title}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">Status</Label>
                <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todo">To Do</SelectItem>
                    <SelectItem value="in-progress">In Progress</SelectItem>
                    <SelectItem value="in-review">In Review</SelectItem>
                    <SelectItem value="done">Done</SelectItem>
                    <SelectItem value="blocked">Blocked</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Priority</Label>
                <Select value={form.priority} onValueChange={(v) => setForm({ ...form, priority: v })}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="critical">Critical</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Assignee</Label>
              <Select value={form.assigneeId?.toString() ?? "none"} onValueChange={(v) => setForm({ ...form, assigneeId: v && v !== "none" ? parseInt(v) : null })}>
                <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Unassigned" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Unassigned</SelectItem>
                  {(members ?? []).map((m) => <SelectItem key={m.id} value={m.id.toString()}>{m.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs flex items-center gap-1">
                Due Date {editTask?.deadlineLocked && !isAdmin && <Lock className="w-3 h-3 text-muted-foreground" />}
              </Label>
              <Input type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} disabled={!!editTask?.deadlineLocked && !isAdmin} className="h-8 text-xs" />
              {editTask?.deadlineLocked && !isAdmin && <p className="text-[10px] text-muted-foreground">Deadline locked — only admins can change it.</p>}
            </div>
            {editTask && attachmentsEnabled && (
              <div className="space-y-1.5">
                <Label className="text-xs flex items-center gap-1.5"><Paperclip className="w-3 h-3" /> Attachments</Label>
                <div className="space-y-1">
                  {(attachments ?? []).length === 0 && (
                    <p className="text-[10px] text-muted-foreground">No attachments yet.</p>
                  )}
                  {(attachments ?? []).map((att) => (
                    <div key={att.id} className="flex items-center gap-2 p-1.5 rounded bg-muted text-xs">
                      <Paperclip className="w-3 h-3 flex-shrink-0 text-muted-foreground" />
                      <span className="flex-1 truncate">{att.originalName}</span>
                      <span className="text-muted-foreground flex-shrink-0">{(att.size / 1024).toFixed(0)} KB</span>
                      <button
                        type="button"
                        onClick={() => deleteAttachment.mutate({ id: editTask.id, attachmentId: att.id })}
                        className="p-0.5 hover:text-destructive transition-colors flex-shrink-0"
                        aria-label="Remove attachment"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
                <input ref={fileInputRef} type="file" className="hidden" onChange={handleFileChange} />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 text-xs w-full"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadAttachment.isPending}
                  data-testid="button-upload-attachment"
                >
                  <Paperclip className="w-3 h-3 mr-1.5" />
                  {uploadAttachment.isPending ? "Uploading…" : "Attach file"}
                </Button>
              </div>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" size="sm" onClick={() => setShowModal(false)}>Cancel</Button>
              <Button type="submit" size="sm" disabled={createTask.isPending || updateTask.isPending} data-testid="button-save-task">
                {editTask ? "Save" : "Create"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
