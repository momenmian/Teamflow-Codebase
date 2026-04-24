import { useState } from "react";
import { Plus, MoreHorizontal, Pencil, Trash2, Shield } from "lucide-react";
import {
  useListMembers, useCreateMember, useUpdateMember, useDeleteMember, useListTeams,
  getListMembersQueryKey, getListTeamsQueryKey,
} from "@workspace/api-client-react";
import type { ListMembersQueryResult } from "@workspace/api-client-react";
type ListMembersResponseItem = ListMembersQueryResult[number];
import { useCurrentMember } from "@/hooks/use-current-member";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { MemberAvatar } from "@/components/member-avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

interface MemberFormData { name: string; email: string; role: string; teamId: number | null; avatarColor: string; }
const defaultForm: MemberFormData = { name: "", email: "", role: "member", teamId: null, avatarColor: "#6366f1" };

export default function MembersPage() {
  const { member: currentMember, isAdmin } = useCurrentMember();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [showModal, setShowModal] = useState(false);
  const [editMember, setEditMember] = useState<ListMembersResponseItem | null>(null);
  const [form, setForm] = useState<MemberFormData>(defaultForm);
  const [roleFilter, setRoleFilter] = useState("");

  const { data: members } = useListMembers({}, { query: { queryKey: getListMembersQueryKey() } });
  const { data: teams } = useListTeams({ query: { queryKey: getListTeamsQueryKey() } });
  const createMember = useCreateMember({ mutation: { onSuccess: () => { queryClient.invalidateQueries({ queryKey: getListMembersQueryKey() }); setShowModal(false); setForm(defaultForm); toast({ title: "Member added" }); } } });
  const updateMember = useUpdateMember({ mutation: { onSuccess: () => { queryClient.invalidateQueries({ queryKey: getListMembersQueryKey() }); setShowModal(false); setEditMember(null); toast({ title: "Member updated" }); } } });
  const deleteMember = useDeleteMember({
    request: { headers: { "X-Requester-Id": currentMember?.id?.toString() ?? "" } },
    mutation: { onSuccess: () => { queryClient.invalidateQueries({ queryKey: getListMembersQueryKey() }); toast({ title: "Member removed" }); } }
  });

  const filtered = (members ?? []).filter((m) => !roleFilter || roleFilter === "all" || m.role === roleFilter);

  const openCreate = () => { setForm(defaultForm); setEditMember(null); setShowModal(true); };
  const openEdit = (m: ListMembersResponseItem) => {
    setForm({ name: m.name, email: m.email ?? "", role: m.role, teamId: m.teamId ?? null, avatarColor: m.avatarColor ?? "#6366f1" });
    setEditMember(m);
    setShowModal(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const data = { name: form.name, email: form.email || undefined, role: form.role, teamId: form.teamId ?? undefined, avatarColor: form.avatarColor, requesterId: currentMember?.id };
    if (editMember) updateMember.mutate({ id: editMember.id, data });
    else createMember.mutate({ data });
  };

  if (!members) return <div className="p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">{[...Array(8)].map((_, i) => <Skeleton key={i} className="h-24" />)}</div>;

  return (
    <div className="p-4 md:p-6 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">Members</h1>
          <p className="text-sm text-muted-foreground">{filtered.length} member{filtered.length !== 1 ? "s" : ""}</p>
        </div>
        {isAdmin && (
          <Button size="sm" onClick={openCreate} data-testid="button-add-member">
            <Plus className="w-3.5 h-3.5 mr-1.5" /> Add Member
          </Button>
        )}
      </div>

      <div className="flex gap-2">
        <Select value={roleFilter} onValueChange={setRoleFilter}>
          <SelectTrigger className="h-7 w-32 text-xs"><SelectValue placeholder="All roles" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All roles</SelectItem>
            <SelectItem value="admin">Admin</SelectItem>
            <SelectItem value="member">Member</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
        {filtered.map((m) => (
          <Card key={m.id} data-testid={`member-card-${m.id}`} className={cn(m.id === currentMember?.id && "ring-1 ring-primary")}>
            <CardContent className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <MemberAvatar name={m.name} color={m.avatarColor} size="md" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate">{m.name}</p>
                    {m.email && <p className="text-[10px] text-muted-foreground truncate">{m.email}</p>}
                  </div>
                </div>
                {isAdmin && m.id !== currentMember?.id && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button data-testid={`member-menu-${m.id}`} className="p-0.5 rounded hover:bg-muted text-muted-foreground flex-shrink-0">
                        <MoreHorizontal className="w-3.5 h-3.5" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => openEdit(m)}><Pencil className="w-3.5 h-3.5 mr-2" /> Edit</DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => deleteMember.mutate({ id: m.id })}>
                        <Trash2 className="w-3.5 h-3.5 mr-2" /> Remove
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>

              <div className="mt-3 flex items-center gap-1.5 flex-wrap">
                <span className={cn("inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium", m.role === "admin" ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground")}>
                  {m.role === "admin" && <Shield className="w-2.5 h-2.5" />}
                  {m.role}
                </span>
                {m.teamName && <span className="text-[10px] text-muted-foreground">{m.teamName}</span>}
              </div>

              <p className="text-[10px] text-muted-foreground mt-1.5">{m.activeTaskCount} active task{m.activeTaskCount !== 1 ? "s" : ""}</p>
            </CardContent>
          </Card>
        ))}
        {filtered.length === 0 && <div className="col-span-full text-center py-12 text-sm text-muted-foreground">No members found.</div>}
      </div>

      {/* Modal */}
      <Dialog open={showModal} onOpenChange={(o) => { setShowModal(o); if (!o) setEditMember(null); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>{editMember ? "Edit Member" : "Add Member"}</DialogTitle></DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-3" data-testid="member-form">
            <div className="space-y-1">
              <Label className="text-xs">Name</Label>
              <Input data-testid="input-member-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Full name" required className="h-8 text-sm" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Email</Label>
              <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="email@company.com" className="h-8 text-xs" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label className="text-xs">Role</Label>
                <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v })}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="member">Member</SelectItem>
                    <SelectItem value="admin">Admin</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Avatar Color</Label>
                <input type="color" value={form.avatarColor} onChange={(e) => setForm({ ...form, avatarColor: e.target.value })} className="h-8 w-full rounded-md border border-input cursor-pointer" />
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
            <DialogFooter>
              <Button type="button" variant="outline" size="sm" onClick={() => setShowModal(false)}>Cancel</Button>
              <Button type="submit" size="sm" disabled={createMember.isPending || updateMember.isPending} data-testid="button-save-member">
                {editMember ? "Save" : "Add"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
