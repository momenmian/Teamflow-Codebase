import { useState } from "react";
import { Link } from "wouter";
import { Plus, MoreHorizontal, Pencil, Trash2, ExternalLink } from "lucide-react";
import {
  useListProjects, useCreateProject, useUpdateProject, useDeleteProject,
  useListTeams, useGetSettings,
  getListProjectsQueryKey, getListTeamsQueryKey, getGetSettingsQueryKey,
} from "@workspace/api-client-react";
import type { ListProjectsQueryResult } from "@workspace/api-client-react";
type ListProjectsResponseItem = ListProjectsQueryResult[number];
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
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { formatDate, isOverdue } from "@/lib/formatters";
import { cn } from "@/lib/utils";

interface ProjectFormData {
  title: string;
  description: string;
  status: string;
  priority: string;
  teamId: number | null;
  startDate: string;
  endDate: string;
}

const defaultForm: ProjectFormData = { title: "", description: "", status: "planning", priority: "medium", teamId: null, startDate: "", endDate: "" };

export default function ProjectsPage() {
  const { isAdmin } = useCurrentMember();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editProject, setEditProject] = useState<ListProjectsResponseItem | null>(null);
  const [form, setForm] = useState<ProjectFormData>(defaultForm);

  const { data: settings } = useGetSettings({ query: { queryKey: getGetSettingsQueryKey() } });
  const pollingInterval = settings ? settings.pollingIntervalSeconds * 1000 : 30000;
  const { data: projects } = useListProjects({}, { query: { queryKey: getListProjectsQueryKey(), refetchInterval: pollingInterval } });
  const { data: teams } = useListTeams({ query: { queryKey: getListTeamsQueryKey() } });
  const createProject = useCreateProject({ mutation: { onSuccess: () => { queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() }); setShowModal(false); setForm(defaultForm); toast({ title: "Project created" }); } } });
  const updateProject = useUpdateProject({ mutation: { onSuccess: () => { queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() }); setShowModal(false); setEditProject(null); toast({ title: "Project updated" }); } } });
  const deleteProject = useDeleteProject({ mutation: { onSuccess: () => { queryClient.invalidateQueries({ queryKey: getListProjectsQueryKey() }); toast({ title: "Project deleted" }); } } });

  const filtered = (projects ?? []).filter((p) => {
    if (statusFilter && statusFilter !== "all" && p.status !== statusFilter) return false;
    if (priorityFilter && priorityFilter !== "all" && p.priority !== priorityFilter) return false;
    return true;
  });

  const openCreate = () => { setForm(defaultForm); setEditProject(null); setShowModal(true); };
  const openEdit = (p: ListProjectsResponseItem) => {
    setForm({ title: p.title, description: p.description ?? "", status: p.status, priority: p.priority, teamId: p.teamId ?? null, startDate: p.startDate ?? "", endDate: p.endDate ?? "" });
    setEditProject(p);
    setShowModal(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const data = { title: form.title, description: form.description || undefined, status: form.status, priority: form.priority, teamId: form.teamId ?? undefined, startDate: form.startDate || undefined, endDate: form.endDate || undefined };
    if (editProject) {
      updateProject.mutate({ id: editProject.id, data });
    } else {
      createProject.mutate({ data });
    }
  };

  if (!projects) {
    return <div className="p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">{[...Array(6)].map((_, i) => <Skeleton key={i} className="h-36" />)}</div>;
  }

  return (
    <div className="p-4 md:p-6 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Projects</h1>
          <p className="text-sm text-muted-foreground">{filtered.length} project{filtered.length !== 1 ? "s" : ""}</p>
        </div>
        {isAdmin && (
          <Button size="sm" onClick={openCreate} data-testid="button-create-project">
            <Plus className="w-3.5 h-3.5 mr-1.5" /> New Project
          </Button>
        )}
      </div>

      {/* Filters */}
      <div className="flex gap-2 flex-wrap">
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="h-8 w-36 text-xs" data-testid="filter-status">
            <SelectValue placeholder="All statuses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            <SelectItem value="planning">Planning</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="on-hold">On Hold</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
          </SelectContent>
        </Select>
        <Select value={priorityFilter} onValueChange={setPriorityFilter}>
          <SelectTrigger className="h-8 w-36 text-xs" data-testid="filter-priority">
            <SelectValue placeholder="All priorities" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All priorities</SelectItem>
            <SelectItem value="low">Low</SelectItem>
            <SelectItem value="medium">Medium</SelectItem>
            <SelectItem value="high">High</SelectItem>
            <SelectItem value="critical">Critical</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Projects grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {filtered.map((project) => (
          <Card key={project.id} className="group hover:shadow-md transition-shadow" data-testid={`project-card-${project.id}`}>
            <CardContent className="p-4">
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex-1 min-w-0">
                  <Link href={`/projects/${project.id}`}>
                    <a className="text-sm font-semibold hover:text-primary transition-colors line-clamp-1">{project.title}</a>
                  </Link>
                  {project.teamName && <p className="text-[10px] text-muted-foreground mt-0.5">{project.teamName}</p>}
                </div>
                <div className="flex items-center gap-1">
                  <Link href={`/projects/${project.id}`}>
                    <a><ExternalLink className="w-3.5 h-3.5 text-muted-foreground hover:text-primary opacity-0 group-hover:opacity-100 transition-opacity" /></a>
                  </Link>
                  {isAdmin && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button data-testid={`project-menu-${project.id}`} className="p-0.5 rounded hover:bg-muted text-muted-foreground">
                          <MoreHorizontal className="w-3.5 h-3.5" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => openEdit(project)}>
                          <Pencil className="w-3.5 h-3.5 mr-2" /> Edit
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          className="text-destructive focus:text-destructive"
                          onClick={() => deleteProject.mutate({ id: project.id })}
                        >
                          <Trash2 className="w-3.5 h-3.5 mr-2" /> Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>
              </div>

              {project.description && (
                <p className="text-xs text-muted-foreground line-clamp-2 mb-2">{project.description}</p>
              )}

              <div className="flex gap-1.5 mb-3">
                <StatusBadge value={project.status} />
                <PriorityBadge value={project.priority} />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">{project.completedTaskCount}/{project.taskCount} tasks</span>
                  <span className="font-semibold">{project.progress}%</span>
                </div>
                <Progress value={project.progress} className="h-1.5" />
              </div>

              {(project.endDate) && (
                <p className={cn("text-[10px] mt-2", project.endDate < new Date().toISOString().split("T")[0] && project.status !== "completed" ? "text-destructive" : "text-muted-foreground")}>
                  Due {formatDate(project.endDate)}
                </p>
              )}
            </CardContent>
          </Card>
        ))}
        {filtered.length === 0 && (
          <div className="col-span-full text-center py-12 text-sm text-muted-foreground">
            No projects found. {isAdmin && <button onClick={openCreate} className="text-primary hover:underline">Create one.</button>}
          </div>
        )}
      </div>

      {/* Create/Edit Modal */}
      <Dialog open={showModal} onOpenChange={(o) => { setShowModal(o); if (!o) setEditProject(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editProject ? "Edit Project" : "New Project"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-3" data-testid="project-form">
            <div className="space-y-1">
              <Label className="text-xs">Title</Label>
              <Input
                data-testid="input-project-title"
                value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Project title" required className="h-8 text-sm"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Description</Label>
              <textarea
                value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Optional description"
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm resize-none h-16 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">Status</Label>
                <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="planning">Planning</SelectItem>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="on-hold">On Hold</SelectItem>
                    <SelectItem value="completed">Completed</SelectItem>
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
              <Label className="text-xs">Team</Label>
              <Select value={form.teamId?.toString() ?? "none"} onValueChange={(v) => setForm({ ...form, teamId: v && v !== "none" ? parseInt(v) : null })}>
                <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="No team" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No team</SelectItem>
                  {(teams ?? []).map((t) => <SelectItem key={t.id} value={t.id.toString()}>{t.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">Start Date</Label>
                <Input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} className="h-8 text-xs" />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">End Date</Label>
                <Input type="date" value={form.endDate} onChange={(e) => setForm({ ...form, endDate: e.target.value })} className="h-8 text-xs" />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" size="sm" onClick={() => setShowModal(false)}>Cancel</Button>
              <Button type="submit" size="sm" disabled={createProject.isPending || updateProject.isPending} data-testid="button-save-project">
                {editProject ? "Save Changes" : "Create Project"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
