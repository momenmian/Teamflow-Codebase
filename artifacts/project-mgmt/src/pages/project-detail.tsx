import { useState } from "react";
import { useRoute, Link } from "wouter";
import { ArrowLeft, Plus, Download, MoreHorizontal, Pencil, Trash2, LayoutList, LayoutGrid } from "lucide-react";
import {
  useGetProject, useListProjectTasks, useGetProjectProgress,
  useCreateTask, useUpdateTask, useDeleteTask,
  useListMembers,
  getGetProjectQueryKey, getListProjectTasksQueryKey, getGetProjectProgressQueryKey,
  getListMembersQueryKey,
} from "@workspace/api-client-react";
import type { ListProjectTasksQueryResult } from "@workspace/api-client-react";
type ListProjectTasksResponseItem = ListProjectTasksQueryResult[number];
import { useCurrentMember } from "@/hooks/use-current-member";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { StatusBadge, PriorityBadge } from "@/components/status-badge";
import { MemberAvatar } from "@/components/member-avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { formatDate, isOverdue } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import { Lock } from "lucide-react";
import { KanbanBoard } from "@/components/kanban-board";
import type { KanbanTask } from "@/components/kanban-board";

interface TaskFormData {
  title: string;
  description: string;
  status: string;
  priority: string;
  assigneeId: number | null;
  dueDate: string;
  labels: string;
}

const defaultTaskForm: TaskFormData = { title: "", description: "", status: "todo", priority: "medium", assigneeId: null, dueDate: "", labels: "" };

export default function ProjectDetailPage() {
  const [, params] = useRoute("/projects/:id");
  const projectId = parseInt(params?.id ?? "0");
  const { member, isAdmin } = useCurrentMember();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [viewMode, setViewMode] = useState<"list" | "board">("list");
  const [statusFilter, setStatusFilter] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editTask, setEditTask] = useState<ListProjectTasksResponseItem | null>(null);
  const [form, setForm] = useState<TaskFormData>(defaultTaskForm);

  const { data: project } = useGetProject(projectId, { query: { enabled: !!projectId, queryKey: getGetProjectQueryKey(projectId) } });
  const { data: tasks } = useListProjectTasks(projectId, {}, { query: { enabled: !!projectId, queryKey: getListProjectTasksQueryKey(projectId, {}) } });
  const { data: progress } = useGetProjectProgress(projectId, { query: { enabled: !!projectId, queryKey: getGetProjectProgressQueryKey(projectId) } });
  const { data: members } = useListMembers({}, { query: { queryKey: getListMembersQueryKey() } });

  const createTask = useCreateTask({ mutation: { onSuccess: () => { queryClient.invalidateQueries({ queryKey: getListProjectTasksQueryKey(projectId, {}) }); queryClient.invalidateQueries({ queryKey: getGetProjectProgressQueryKey(projectId) }); setShowModal(false); setForm(defaultTaskForm); toast({ title: "Task created" }); } } });
  const updateTask = useUpdateTask({ mutation: { onSuccess: () => { queryClient.invalidateQueries({ queryKey: getListProjectTasksQueryKey(projectId, {}) }); queryClient.invalidateQueries({ queryKey: getGetProjectProgressQueryKey(projectId) }); setShowModal(false); setEditTask(null); toast({ title: "Task updated" }); } } });
  const deleteTask = useDeleteTask({ mutation: { onSuccess: () => { queryClient.invalidateQueries({ queryKey: getListProjectTasksQueryKey(projectId, {}) }); queryClient.invalidateQueries({ queryKey: getGetProjectProgressQueryKey(projectId) }); toast({ title: "Task deleted" }); } } });

  const filtered = (tasks ?? []).filter((t) => !statusFilter || statusFilter === "all" || t.status === statusFilter);

  const openCreate = () => { setForm(defaultTaskForm); setEditTask(null); setShowModal(true); };
  const openEdit = (t: ListProjectTasksResponseItem | KanbanTask) => {
    const task = "description" in t ? t : (tasks ?? []).find((x) => x.id === t.id);
    if (!task) return;
    setForm({ title: task.title, description: task.description ?? "", status: task.status, priority: task.priority, assigneeId: task.assigneeId ?? null, dueDate: task.dueDate ?? "", labels: (task.labels ?? []).join(", ") });
    setEditTask(task);
    setShowModal(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const data = {
      title: form.title, description: form.description || undefined, projectId, status: form.status, priority: form.priority,
      assigneeId: form.assigneeId ?? undefined, dueDate: form.dueDate || undefined,
      labels: form.labels ? form.labels.split(",").map((l) => l.trim()).filter(Boolean) : [],
      requesterId: member?.id,
    };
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

  if (!project) return <div className="p-6"><Skeleton className="h-8 w-64" /></div>;

  return (
    <div className="p-4 md:p-6 space-y-5">
      <div className="flex items-center gap-2">
        <Link href="/projects">
          <a className="text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="w-4 h-4" />
          </a>
        </Link>
        <div className="flex-1 min-w-0">
          <h1 className="text-xl font-semibold truncate">{project.title}</h1>
          {project.teamName && <p className="text-xs text-muted-foreground">{project.teamName}</p>}
        </div>
        <a href={`/api/export/projects/pdf?projectId=${project.id}`} download data-testid="button-export-pdf">
          <Button variant="outline" size="sm" className="h-8 text-xs">
            <Download className="w-3.5 h-3.5 mr-1.5" /> PDF
          </Button>
        </a>
      </div>

      {/* Progress & stats */}
      {progress && (
        <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
          {[
            { label: "Total", value: progress.totalTasks },
            { label: "To Do", value: progress.todoTasks },
            { label: "In Progress", value: progress.inProgressTasks },
            { label: "In Review", value: progress.inReviewTasks },
            { label: "Done", value: progress.doneTasks },
            { label: "Blocked", value: progress.blockedTasks },
          ].map(({ label, value }) => (
            <Card key={label}>
              <CardContent className="p-3 text-center">
                <p className="text-lg font-bold" data-testid={`stat-${label.toLowerCase().replace(" ", "-")}`}>{value}</p>
                <p className="text-[10px] text-muted-foreground">{label}</p>
              </CardContent>
            </Card>
          ))}
          <div className="col-span-full">
            <div className="flex items-center justify-between text-xs mb-1">
              <span className="text-muted-foreground">Overall progress</span>
              <span className="font-semibold">{progress.progress}%</span>
            </div>
            <Progress value={progress.progress} className="h-2" />
          </div>
        </div>
      )}

      {/* Tasks */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold">Tasks</h2>
            <span className="text-xs text-muted-foreground">({filtered.length})</span>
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
            {viewMode === "list" && (
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="h-7 w-32 text-xs"><SelectValue placeholder="All statuses" /></SelectTrigger>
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
            <Button size="sm" onClick={openCreate} className="h-7 text-xs" data-testid="button-add-task">
              <Plus className="w-3 h-3 mr-1" /> Task
            </Button>
          </div>
        </div>

        {/* Board view */}
        {viewMode === "board" && (
          <KanbanBoard
            tasks={tasks ?? []}
            onStatusChange={handleStatusChange}
            onEdit={openEdit}
            onDelete={handleDeleteTask}
          />
        )}

        {/* List view */}
        {viewMode === "list" && (
          <div className="space-y-1.5">
            {filtered.map((task) => (
              <Card key={task.id} className="group" data-testid={`task-row-${task.id}`}>
                <CardContent className="p-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-medium truncate">{task.title}</span>
                        {task.deadlineLocked && <Lock className="w-3 h-3 text-muted-foreground flex-shrink-0" />}
                      </div>
                      <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                        <StatusBadge value={task.status} />
                        <PriorityBadge value={task.priority} />
                        {task.dueDate && (
                          <span className={cn("text-[10px]", isOverdue(task.dueDate, task.status) ? "text-destructive font-medium" : "text-muted-foreground")}>
                            {formatDate(task.dueDate)}
                          </span>
                        )}
                      </div>
                    </div>
                    {task.assigneeName && (
                      <MemberAvatar name={task.assigneeName} color={task.assigneeColor} size="xs" />
                    )}
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button data-testid={`task-menu-${task.id}`} className="p-1 rounded hover:bg-muted text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity">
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
              <div className="text-center py-8 text-sm text-muted-foreground">No tasks found.</div>
            )}
          </div>
        )}
      </div>

      {/* Task modal */}
      <Dialog open={showModal} onOpenChange={(o) => { setShowModal(o); if (!o) setEditTask(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>{editTask ? "Edit Task" : "New Task"}</DialogTitle></DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-3" data-testid="task-form">
            <div className="space-y-1">
              <Label className="text-xs">Title</Label>
              <Input data-testid="input-task-title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Task title" required className="h-8 text-sm" />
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
                Due Date
                {editTask?.deadlineLocked && !isAdmin && <Lock className="w-3 h-3 text-muted-foreground" />}
              </Label>
              <Input
                type="date" value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                disabled={!!editTask?.deadlineLocked && !isAdmin}
                className="h-8 text-xs"
              />
              {editTask?.deadlineLocked && !isAdmin && <p className="text-[10px] text-muted-foreground">Deadline locked — only admins can change it.</p>}
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Labels (comma-separated)</Label>
              <Input value={form.labels} onChange={(e) => setForm({ ...form, labels: e.target.value })} placeholder="e.g. frontend, design" className="h-8 text-xs" />
            </div>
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
