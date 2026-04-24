import { useState, useEffect } from "react";
import { Save, Download } from "lucide-react";
import { useGetSettings, useUpdateSettings, getGetSettingsQueryKey } from "@workspace/api-client-react";
import { useCurrentMember } from "@/hooks/use-current-member";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";

export default function SettingsPage() {
  const { member } = useCurrentMember();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: settings } = useGetSettings({ query: { queryKey: getGetSettingsQueryKey() } });
  const updateSettings = useUpdateSettings({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetSettingsQueryKey() });
        toast({ title: "Settings saved" });
      },
      onError: () => toast({ title: "Failed to save settings", variant: "destructive" }),
    }
  });

  const [form, setForm] = useState({
    fileAttachmentsEnabled: true,
    notifyOnAssignment: true,
    notifyOnDeadline: true,
    notifyOnStatusChange: false,
    pollingIntervalSeconds: 30,
    deadlineLockPolicy: "on_assignment",
    pdfWatermark: "TeamFlow",
    excelIncludeDescription: true,
  });

  useEffect(() => {
    if (settings) {
      setForm({
        fileAttachmentsEnabled: settings.fileAttachmentsEnabled ?? true,
        notifyOnAssignment: settings.notifyOnAssignment ?? true,
        notifyOnDeadline: settings.notifyOnDeadline ?? true,
        notifyOnStatusChange: settings.notifyOnStatusChange ?? false,
        pollingIntervalSeconds: settings.pollingIntervalSeconds ?? 30,
        deadlineLockPolicy: settings.deadlineLockPolicy ?? "on_assignment",
        pdfWatermark: settings.pdfWatermark ?? "TeamFlow",
        excelIncludeDescription: settings.excelIncludeDescription ?? true,
      });
    }
  }, [settings]);

  const handleSave = () => {
    if (!member?.id) return;
    updateSettings.mutate({ data: { ...form, requesterId: member.id } });
  };

  if (!settings) return <div className="p-6 space-y-4">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24" />)}</div>;

  return (
    <div className="p-4 md:p-6 space-y-5 max-w-2xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Settings</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Admin configuration for TeamFlow</p>
        </div>
        <Button size="sm" onClick={handleSave} disabled={updateSettings.isPending} data-testid="button-save-settings">
          <Save className="w-3.5 h-3.5 mr-1.5" />
          {updateSettings.isPending ? "Saving..." : "Save Changes"}
        </Button>
      </div>

      {/* Features */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Features</CardTitle>
          <CardDescription className="text-xs">Enable or disable platform features</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <Label className="text-sm font-medium">File Attachments</Label>
              <p className="text-xs text-muted-foreground">Allow file uploads on tasks</p>
            </div>
            <Switch
              data-testid="toggle-file-attachments"
              checked={form.fileAttachmentsEnabled}
              onCheckedChange={(v) => setForm({ ...form, fileAttachmentsEnabled: v })}
            />
          </div>
        </CardContent>
      </Card>

      {/* Notifications */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Notifications</CardTitle>
          <CardDescription className="text-xs">Configure which events trigger notifications</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {[
            { key: "notifyOnAssignment", label: "Task Assignment", desc: "When a member is assigned to a task" },
            { key: "notifyOnDeadline", label: "Deadline Reminders", desc: "When a task's deadline is approaching" },
            { key: "notifyOnStatusChange", label: "Status Changes", desc: "When a task's status is updated" },
          ].map(({ key, label, desc }) => (
            <div key={key} className="flex items-center justify-between">
              <div>
                <Label className="text-sm font-medium">{label}</Label>
                <p className="text-xs text-muted-foreground">{desc}</p>
              </div>
              <Switch
                data-testid={`toggle-${key}`}
                checked={form[key as keyof typeof form] as boolean}
                onCheckedChange={(v) => setForm({ ...form, [key]: v })}
              />
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Task Rules */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Task Rules</CardTitle>
          <CardDescription className="text-xs">Configure task behavior and policies</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label className="text-sm font-medium">Deadline Lock Policy</Label>
            <p className="text-xs text-muted-foreground">When task deadlines are locked (only admins can change them)</p>
            <Select value={form.deadlineLockPolicy} onValueChange={(v) => setForm({ ...form, deadlineLockPolicy: v })}>
              <SelectTrigger className="h-8 text-xs w-48" data-testid="select-deadline-policy">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="on_assignment">On Assignment</SelectItem>
                <SelectItem value="never">Never</SelectItem>
                <SelectItem value="always">Always</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-sm font-medium">Polling Interval</Label>
              <span className="text-xs text-muted-foreground">{form.pollingIntervalSeconds}s</span>
            </div>
            <p className="text-xs text-muted-foreground">How often the dashboard refreshes (seconds)</p>
            <Slider
              data-testid="slider-polling-interval"
              min={10}
              max={300}
              step={10}
              value={[form.pollingIntervalSeconds]}
              onValueChange={([v]) => setForm({ ...form, pollingIntervalSeconds: v })}
              className="w-48"
            />
          </div>
        </CardContent>
      </Card>

      {/* Export */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Export Settings</CardTitle>
          <CardDescription className="text-xs">Configure export behavior</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label className="text-sm font-medium">PDF Watermark</Label>
            <Input
              data-testid="input-pdf-watermark"
              value={form.pdfWatermark}
              onChange={(e) => setForm({ ...form, pdfWatermark: e.target.value })}
              placeholder="TeamFlow"
              className="h-8 text-xs w-48"
            />
          </div>
          <div className="flex items-center justify-between">
            <div>
              <Label className="text-sm font-medium">Include Description in Excel</Label>
              <p className="text-xs text-muted-foreground">Add task descriptions to Excel exports</p>
            </div>
            <Switch
              data-testid="toggle-excel-description"
              checked={form.excelIncludeDescription}
              onCheckedChange={(v) => setForm({ ...form, excelIncludeDescription: v })}
            />
          </div>
        </CardContent>
      </Card>

      {/* Export buttons */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Export Data</CardTitle>
          <CardDescription className="text-xs">Download reports and data exports</CardDescription>
        </CardHeader>
        <CardContent className="flex gap-2 flex-wrap">
          <a href="/api/export/tasks/excel" download data-testid="export-tasks-excel">
            <Button variant="outline" size="sm" className="text-xs h-8">
              <Download className="w-3.5 h-3.5 mr-1.5" /> Tasks Excel
            </Button>
          </a>
          <a href="/api/export/projects/pdf" download data-testid="export-projects-pdf">
            <Button variant="outline" size="sm" className="text-xs h-8">
              <Download className="w-3.5 h-3.5 mr-1.5" /> Projects PDF
            </Button>
          </a>
          <a href={`/api/export/dashboard/pdf?memberId=${member?.id}`} download data-testid="export-dashboard-pdf">
            <Button variant="outline" size="sm" className="text-xs h-8">
              <Download className="w-3.5 h-3.5 mr-1.5" /> Dashboard PDF
            </Button>
          </a>
        </CardContent>
      </Card>
    </div>
  );
}
