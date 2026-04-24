import { useState } from "react";
import { Plus, MoreHorizontal, Pencil, Trash2, UserPlus, UserMinus } from "lucide-react";
import {
  useListTeams, useCreateTeam, useUpdateTeam, useDeleteTeam,
  useAddTeamMember, useRemoveTeamMember, useListMembers,
  getListTeamsQueryKey, getListMembersQueryKey,
} from "@workspace/api-client-react";
import type { ListTeamsQueryResult } from "@workspace/api-client-react";
type ListTeamsResponseItem = ListTeamsQueryResult[number];
import { useCurrentMember } from "@/hooks/use-current-member";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { MemberAvatar } from "@/components/member-avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";

interface TeamFormData { name: string; description: string; color: string; }
const defaultForm: TeamFormData = { name: "", description: "", color: "#6366f1" };

export default function TeamsPage() {
  const { isAdmin } = useCurrentMember();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [showModal, setShowModal] = useState(false);
  const [editTeam, setEditTeam] = useState<ListTeamsResponseItem | null>(null);
  const [form, setForm] = useState<TeamFormData>(defaultForm);
  const [addMemberOpen, setAddMemberOpen] = useState<number | null>(null);
  const [selectedMember, setSelectedMember] = useState("");

  const { data: teams } = useListTeams({ query: { queryKey: getListTeamsQueryKey() } });
  const { data: members } = useListMembers({}, { query: { queryKey: getListMembersQueryKey() } });
  const createTeam = useCreateTeam({ mutation: { onSuccess: () => { queryClient.invalidateQueries({ queryKey: getListTeamsQueryKey() }); setShowModal(false); setForm(defaultForm); toast({ title: "Team created" }); } } });
  const updateTeam = useUpdateTeam({ mutation: { onSuccess: () => { queryClient.invalidateQueries({ queryKey: getListTeamsQueryKey() }); setShowModal(false); setEditTeam(null); toast({ title: "Team updated" }); } } });
  const deleteTeam = useDeleteTeam({ mutation: { onSuccess: () => { queryClient.invalidateQueries({ queryKey: getListTeamsQueryKey() }); toast({ title: "Team deleted" }); } } });
  const addMember = useAddTeamMember({ mutation: { onSuccess: () => { queryClient.invalidateQueries({ queryKey: getListTeamsQueryKey() }); setAddMemberOpen(null); setSelectedMember(""); toast({ title: "Member added" }); } } });
  const removeMember = useRemoveTeamMember({ mutation: { onSuccess: () => { queryClient.invalidateQueries({ queryKey: getListTeamsQueryKey() }); toast({ title: "Member removed" }); } } });

  const openCreate = () => { setForm(defaultForm); setEditTeam(null); setShowModal(true); };
  const openEdit = (t: ListTeamsResponseItem) => { setForm({ name: t.name, description: t.description ?? "", color: t.color ?? "#6366f1" }); setEditTeam(t); setShowModal(true); };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (editTeam) updateTeam.mutate({ id: editTeam.id, data: form });
    else createTeam.mutate({ data: form });
  };

  if (!teams) return <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-40" />)}</div>;

  return (
    <div className="p-4 md:p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Teams</h1>
          <p className="text-sm text-muted-foreground">{teams.length} team{teams.length !== 1 ? "s" : ""}</p>
        </div>
        {isAdmin && (
          <Button size="sm" onClick={openCreate} data-testid="button-create-team">
            <Plus className="w-3.5 h-3.5 mr-1.5" /> New Team
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {teams.map((team) => (
          <Card key={team.id} data-testid={`team-card-${team.id}`}>
            <CardHeader className="pb-2 pt-4 px-4">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg flex-shrink-0" style={{ backgroundColor: team.color ?? "#6366f1" }} />
                  <div>
                    <CardTitle className="text-sm font-semibold">{team.name}</CardTitle>
                    {team.description && <p className="text-xs text-muted-foreground">{team.description}</p>}
                  </div>
                </div>
                {isAdmin && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <button data-testid={`team-menu-${team.id}`} className="p-1 rounded hover:bg-muted text-muted-foreground">
                        <MoreHorizontal className="w-3.5 h-3.5" />
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => openEdit(team)}><Pencil className="w-3.5 h-3.5 mr-2" /> Edit</DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setAddMemberOpen(team.id)}><UserPlus className="w-3.5 h-3.5 mr-2" /> Add member</DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => deleteTeam.mutate({ id: team.id })}>
                        <Trash2 className="w-3.5 h-3.5 mr-2" /> Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>
            </CardHeader>
            <CardContent className="px-4 pb-4">
              <p className="text-xs font-medium text-muted-foreground mb-2">{team.memberCount} member{team.memberCount !== 1 ? "s" : ""}</p>
              <div className="flex flex-wrap gap-1.5">
                {team.members?.map((m) => (
                  <div key={m.id} className="flex items-center gap-1.5 bg-muted rounded-full pl-1 pr-2 py-0.5 group/member" data-testid={`team-member-${m.id}`}>
                    <MemberAvatar name={m.name} color={m.avatarColor} size="xs" />
                    <span className="text-xs">{m.name}</span>
                    {isAdmin && (
                      <button
                        onClick={() => removeMember.mutate({ id: team.id, memberId: m.id })}
                        className="w-3.5 h-3.5 flex items-center justify-center rounded-full text-muted-foreground hover:text-destructive opacity-0 group-hover/member:opacity-100 transition-opacity ml-0.5"
                        data-testid={`remove-member-${m.id}`}
                      >
                        <UserMinus className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                ))}
                {team.members?.length === 0 && <span className="text-xs text-muted-foreground">No members yet</span>}
              </div>
            </CardContent>
          </Card>
        ))}
        {teams.length === 0 && <div className="col-span-full text-center py-12 text-sm text-muted-foreground">No teams yet.</div>}
      </div>

      {/* Create/Edit Team Modal */}
      <Dialog open={showModal} onOpenChange={(o) => { setShowModal(o); if (!o) setEditTeam(null); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader><DialogTitle>{editTeam ? "Edit Team" : "New Team"}</DialogTitle></DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-3" data-testid="team-form">
            <div className="space-y-1">
              <Label className="text-xs">Name</Label>
              <Input data-testid="input-team-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Team name" required className="h-8 text-sm" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Description</Label>
              <Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Optional" className="h-8 text-xs" />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">Color</Label>
              <input type="color" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} className="h-8 w-full rounded-md border border-input cursor-pointer" />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" size="sm" onClick={() => setShowModal(false)}>Cancel</Button>
              <Button type="submit" size="sm" disabled={createTeam.isPending || updateTeam.isPending} data-testid="button-save-team">
                {editTeam ? "Save" : "Create"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add member to team Modal */}
      <Dialog open={addMemberOpen !== null} onOpenChange={(o) => { if (!o) setAddMemberOpen(null); }}>
        <DialogContent className="max-w-xs">
          <DialogHeader><DialogTitle>Add Member to Team</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <Select value={selectedMember} onValueChange={setSelectedMember}>
              <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select member" /></SelectTrigger>
              <SelectContent>
                {(members ?? []).map((m) => <SelectItem key={m.id} value={m.id.toString()}>{m.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <DialogFooter>
              <Button size="sm" disabled={!selectedMember || addMember.isPending}
                onClick={() => addMemberOpen !== null && addMember.mutate({ id: addMemberOpen, data: { memberId: parseInt(selectedMember) } })}
                data-testid="button-add-member"
              >
                Add
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
