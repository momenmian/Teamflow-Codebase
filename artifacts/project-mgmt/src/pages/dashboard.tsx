import { Link } from "wouter";
import { FolderKanban, CheckSquare, AlertTriangle, TrendingUp, Clock, Users } from "lucide-react";
import {
  useGetDashboardSummary,
  useGetTeamWorkload,
  getGetDashboardSummaryQueryKey,
  getGetTeamWorkloadQueryKey,
  useGetSettings,
  getGetSettingsQueryKey,
} from "@workspace/api-client-react";
import { useCurrentMember } from "@/hooks/use-current-member";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { StatusBadge, PriorityBadge } from "@/components/status-badge";
import { MemberAvatar } from "@/components/member-avatar";
import { formatDate, formatRelativeTime, isOverdue } from "@/lib/formatters";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

function StatCard({ title, value, icon: Icon, color, sub }: {
  title: string;
  value: number;
  icon: React.ElementType;
  color: string;
  sub?: string;
}) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs font-medium text-muted-foreground">{title}</p>
            <p className="text-2xl font-bold mt-0.5" data-testid={`stat-${title.toLowerCase().replace(/\s/g, "-")}`}>{value}</p>
            {sub && <p className="text-xs text-muted-foreground mt-0.5">{sub}</p>}
          </div>
          <div className={cn("w-9 h-9 rounded-lg flex items-center justify-center", color)}>
            <Icon className="w-4.5 h-4.5" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function DashboardPage() {
  const { member } = useCurrentMember();

  const { data: settings } = useGetSettings({ query: { queryKey: getGetSettingsQueryKey() } });
  const pollingInterval = settings ? settings.pollingIntervalSeconds * 1000 : 30000;

  const { data: summary } = useGetDashboardSummary({
    query: {
      queryKey: getGetDashboardSummaryQueryKey(),
      refetchInterval: pollingInterval,
    }
  });

  const { data: workload } = useGetTeamWorkload({
    query: {
      queryKey: getGetTeamWorkloadQueryKey(),
      refetchInterval: pollingInterval,
    }
  });

  if (!summary) {
    return (
      <div className="p-6 space-y-4">
        <Skeleton className="h-8 w-48" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24" />)}
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Dashboard</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Welcome back, {member?.name?.split(" ")[0]}</p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard title="Total Projects" value={summary.totalProjects} icon={FolderKanban} color="bg-primary/10 text-primary" sub={`${summary.activeProjects} active`} />
        <StatCard title="Open Tasks" value={summary.todoTasks + summary.inProgressTasks} icon={CheckSquare} color="bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400" sub={`${summary.inProgressTasks} in progress`} />
        <StatCard title="Overdue" value={summary.overdueTasks} icon={AlertTriangle} color={summary.overdueTasks > 0 ? "bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400" : "bg-muted text-muted-foreground"} />
        <StatCard title="Completed" value={summary.doneTasks} icon={TrendingUp} color="bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400" sub={`of ${summary.totalTasks} tasks`} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Project progress */}
        <div className="lg:col-span-2 space-y-3">
          <h2 className="text-sm font-semibold">Project Progress</h2>
          <div className="space-y-2">
            {summary.projectProgress?.map((p) => (
              <Card key={p.projectId}>
                <CardContent className="p-3">
                  <div className="flex items-center justify-between mb-1.5">
                    <Link href={`/projects/${p.projectId}`}>
                      <a className="text-sm font-medium hover:text-primary transition-colors truncate max-w-[200px]" data-testid={`project-progress-${p.projectId}`}>
                        {p.title}
                      </a>
                    </Link>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground flex-shrink-0">
                      <span>{p.doneTasks}/{p.totalTasks}</span>
                      <span className="font-semibold text-foreground">{p.progress}%</span>
                    </div>
                  </div>
                  <Progress value={p.progress} className="h-1.5" />
                  {p.overdueTasks > 0 && (
                    <p className="text-xs text-destructive mt-1">{p.overdueTasks} overdue</p>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        {/* Right column */}
        <div className="space-y-4">
          {/* Upcoming deadlines */}
          <div>
            <h2 className="text-sm font-semibold mb-2">Upcoming Deadlines</h2>
            <div className="space-y-1.5">
              {summary.upcomingDeadlines?.length === 0 && (
                <p className="text-xs text-muted-foreground">No upcoming deadlines</p>
              )}
              {summary.upcomingDeadlines?.map((task) => (
                <Card key={task.id}>
                  <CardContent className="p-2.5">
                    <div className="flex items-start gap-2">
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium truncate">{task.title}</p>
                        <p className="text-[10px] text-muted-foreground">{task.projectTitle}</p>
                      </div>
                      <div className="flex-shrink-0 text-right">
                        <p className={cn("text-[10px] font-medium", isOverdue(task.dueDate, task.status) ? "text-destructive" : "text-muted-foreground")}>
                          {formatDate(task.dueDate)}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>

          {/* Team workload */}
          {workload && workload.length > 0 && (
            <div>
              <h2 className="text-sm font-semibold mb-2">Team Workload</h2>
              <div className="space-y-2">
                {workload.map((team) => (
                  <div key={team.teamId} data-testid={`workload-team-${team.teamId}`}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-medium">{team.teamName}</span>
                      <span className="text-muted-foreground">{team.completedTasks}/{team.totalTasks}</span>
                    </div>
                    <Progress
                      value={team.totalTasks > 0 ? Math.round((team.completedTasks / team.totalTasks) * 100) : 0}
                      className="h-1.5"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Recent activity */}
      {summary.recentActivity && summary.recentActivity.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-sm font-semibold">Recent Activity</h2>
            <Link href="/activity">
              <a className="text-xs text-primary hover:underline">View all</a>
            </Link>
          </div>
          <Card>
            <CardContent className="p-0 divide-y">
              {summary.recentActivity.slice(0, 5).map((log) => (
                <div key={log.id} className="flex items-center gap-2.5 px-3 py-2.5" data-testid={`activity-log-${log.id}`}>
                  <MemberAvatar name={log.actorName ?? "System"} color={log.actorColor} size="xs" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs">
                      <span className="font-medium">{log.actorName ?? "System"}</span>
                      <span className="text-muted-foreground"> {log.action} </span>
                      <span className="font-medium">{log.entityTitle}</span>
                    </p>
                  </div>
                  <span className="text-[10px] text-muted-foreground flex-shrink-0">{formatRelativeTime(log.createdAt)}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
