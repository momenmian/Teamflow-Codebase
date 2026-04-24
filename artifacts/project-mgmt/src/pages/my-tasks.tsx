import { Lock } from "lucide-react";
import { useGetMemberTasks, getGetMemberTasksQueryKey } from "@workspace/api-client-react";
import { useCurrentMember } from "@/hooks/use-current-member";
import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge, PriorityBadge } from "@/components/status-badge";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDate, isOverdue, STATUS_LABELS } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import { Link } from "wouter";

const STATUS_ORDER = ["blocked", "in-progress", "in-review", "todo", "done"];

export default function MyTasksPage() {
  const { member } = useCurrentMember();

  const { data: tasks } = useGetMemberTasks(member?.id ?? 0, {}, {
    query: { enabled: !!member?.id, queryKey: getGetMemberTasksQueryKey(member?.id ?? 0, {}) }
  });

  if (!tasks) {
    return <div className="p-6 space-y-2">{[...Array(6)].map((_, i) => <Skeleton key={i} className="h-12" />)}</div>;
  }

  const grouped = STATUS_ORDER.reduce((acc, status) => {
    const group = tasks.filter((t) => t.status === status);
    if (group.length > 0) acc[status] = group;
    return acc;
  }, {} as Record<string, typeof tasks>);

  return (
    <div className="p-4 md:p-6 space-y-5">
      <div>
        <h1 className="text-xl font-semibold">My Tasks</h1>
        <p className="text-sm text-muted-foreground mt-0.5">{tasks.length} task{tasks.length !== 1 ? "s" : ""} assigned to you</p>
      </div>

      {tasks.length === 0 && (
        <div className="text-center py-16 text-sm text-muted-foreground">No tasks assigned to you yet.</div>
      )}

      {STATUS_ORDER.filter((s) => grouped[s]).map((status) => (
        <div key={status}>
          <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
            {STATUS_LABELS[status] ?? status} <span className="ml-1 font-normal">({grouped[status].length})</span>
          </h2>
          <div className="space-y-1.5">
            {grouped[status].map((task) => (
              <Card key={task.id} data-testid={`my-task-${task.id}`}>
                <CardContent className="p-3">
                  <div className="flex items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-medium truncate">{task.title}</span>
                        {task.deadlineLocked && <Lock className="w-3 h-3 text-muted-foreground flex-shrink-0" />}
                      </div>
                      <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                        <PriorityBadge value={task.priority} />
                        <Link href={`/projects/${task.projectId}`}>
                          <a className="text-[10px] text-muted-foreground hover:text-primary transition-colors">{task.projectTitle}</a>
                        </Link>
                        {task.dueDate && (
                          <span className={cn("text-[10px]", isOverdue(task.dueDate, task.status) ? "text-destructive font-medium" : "text-muted-foreground")}>
                            {isOverdue(task.dueDate, task.status) ? "Overdue — " : ""}{formatDate(task.dueDate)}
                          </span>
                        )}
                      </div>
                    </div>
                    <StatusBadge value={task.status} />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
