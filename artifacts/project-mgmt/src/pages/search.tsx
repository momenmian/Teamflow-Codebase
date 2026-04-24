import { useState } from "react";
import { useSearch, getSearchQueryKey } from "@workspace/api-client-react";
import { Link } from "wouter";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge, PriorityBadge } from "@/components/status-badge";
import { MemberAvatar } from "@/components/member-avatar";
import { cn } from "@/lib/utils";

export default function SearchPage() {
  const [query, setQuery] = useState("");

  const { data: results } = useSearch(
    { q: query },
    { query: { enabled: query.trim().length >= 2, queryKey: getSearchQueryKey({ q: query }) } }
  );

  const hasResults = results && (results.projects.length + results.tasks.length + results.members.length) > 0;

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-2xl">
      <div>
        <h1 className="text-xl font-semibold">Search</h1>
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          data-testid="input-search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search projects, tasks, members..."
          className="pl-9 h-10 text-sm"
          autoFocus
        />
      </div>

      {query.trim().length >= 2 && !results && (
        <p className="text-sm text-muted-foreground">Searching...</p>
      )}

      {query.trim().length >= 2 && results && !hasResults && (
        <p className="text-sm text-muted-foreground">No results found for "{query}".</p>
      )}

      {results && results.projects.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Projects ({results.projects.length})</h2>
          <div className="space-y-1.5">
            {results.projects.map((p) => (
              <Link key={p.id} href={`/projects/${p.id}`}>
                <a>
                  <Card className="hover:bg-muted/50 transition-colors" data-testid={`search-project-${p.id}`}>
                    <CardContent className="p-3 flex items-center gap-2.5">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{p.title}</p>
                        {p.teamName && <p className="text-[10px] text-muted-foreground">{p.teamName}</p>}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <StatusBadge value={p.status} />
                        <PriorityBadge value={p.priority} />
                      </div>
                    </CardContent>
                  </Card>
                </a>
              </Link>
            ))}
          </div>
        </div>
      )}

      {results && results.tasks.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Tasks ({results.tasks.length})</h2>
          <div className="space-y-1.5">
            {results.tasks.map((t) => (
              <Link key={t.id} href={`/projects/${t.projectId}`}>
                <a>
                  <Card className="hover:bg-muted/50 transition-colors" data-testid={`search-task-${t.id}`}>
                    <CardContent className="p-3 flex items-center gap-2.5">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{t.title}</p>
                        <p className="text-[10px] text-muted-foreground">{t.projectTitle}</p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <StatusBadge value={t.status} />
                        {t.assigneeName && <MemberAvatar name={t.assigneeName} color={t.assigneeColor} size="xs" />}
                      </div>
                    </CardContent>
                  </Card>
                </a>
              </Link>
            ))}
          </div>
        </div>
      )}

      {results && results.members.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Members ({results.members.length})</h2>
          <div className="space-y-1.5">
            {results.members.map((m) => (
              <Link key={m.id} href="/members">
                <a>
                  <Card className="hover:bg-muted/50 transition-colors" data-testid={`search-member-${m.id}`}>
                    <CardContent className="p-3 flex items-center gap-2.5">
                      <MemberAvatar name={m.name} color={m.avatarColor} size="sm" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium">{m.name}</p>
                        <p className="text-[10px] text-muted-foreground">{m.teamName ?? "No team"} · {m.activeTaskCount} active tasks</p>
                      </div>
                      <span className={cn("text-[10px] px-1.5 py-0.5 rounded font-medium", m.role === "admin" ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground")}>
                        {m.role}
                      </span>
                    </CardContent>
                  </Card>
                </a>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
