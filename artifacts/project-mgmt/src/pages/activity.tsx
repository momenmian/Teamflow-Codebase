import { useListActivity, getListActivityQueryKey } from "@workspace/api-client-react";
import { MemberAvatar } from "@/components/member-avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { formatRelativeTime } from "@/lib/formatters";
import { Card, CardContent } from "@/components/ui/card";

export default function ActivityPage() {
  const { data: activity } = useListActivity({ limit: 100 }, { query: { queryKey: getListActivityQueryKey({ limit: 100 }) } });

  if (!activity) {
    return (
      <div className="p-6 space-y-2">
        {[...Array(10)].map((_, i) => <Skeleton key={i} className="h-12" />)}
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Activity</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Recent actions across all projects</p>
      </div>

      {activity.length === 0 && (
        <div className="text-center py-16 text-sm text-muted-foreground">No activity yet.</div>
      )}

      <Card>
        <CardContent className="p-0 divide-y">
          {activity.map((log) => (
            <div key={log.id} className="flex items-start gap-3 px-4 py-3" data-testid={`activity-item-${log.id}`}>
              <MemberAvatar name={log.actorName ?? "System"} color={log.actorColor} size="sm" />
              <div className="flex-1 min-w-0">
                <p className="text-sm">
                  <span className="font-medium">{log.actorName ?? "System"}</span>
                  <span className="text-muted-foreground"> {log.action} </span>
                  <span className="font-medium">{log.entityTitle}</span>
                </p>
                <div className="flex items-center gap-2 mt-0.5">
                  <span className="text-[10px] text-muted-foreground capitalize">{log.entityType}</span>
                  <span className="text-[10px] text-muted-foreground">·</span>
                  <span className="text-[10px] text-muted-foreground">{formatRelativeTime(log.createdAt)}</span>
                </div>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
