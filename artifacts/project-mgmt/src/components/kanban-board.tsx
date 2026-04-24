import { useState } from "react";
import { DndContext, DragOverlay, useDraggable, useDroppable, PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import type { DragEndEvent, DragStartEvent } from "@dnd-kit/core";
import { AnimatePresence, motion } from "framer-motion";
import { Lock, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import { PriorityBadge } from "@/components/status-badge";
import { MemberAvatar } from "@/components/member-avatar";
import { formatDate, isOverdue } from "@/lib/formatters";
import { cn } from "@/lib/utils";

export const KANBAN_COLUMNS = [
  { id: "todo", label: "To Do", headerClass: "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300" },
  { id: "in-progress", label: "In Progress", headerClass: "bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300" },
  { id: "in-review", label: "In Review", headerClass: "bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300" },
  { id: "done", label: "Done", headerClass: "bg-green-100 dark:bg-green-900/40 text-green-700 dark:text-green-300" },
  { id: "blocked", label: "Blocked", headerClass: "bg-red-100 dark:bg-red-900/40 text-red-700 dark:text-red-300" },
];

export interface KanbanTask {
  id: number;
  title: string;
  status: string;
  priority: string;
  dueDate?: string | null;
  assigneeName?: string | null;
  assigneeColor?: string | null;
  projectTitle?: string | null;
  deadlineLocked?: boolean | null;
}

interface KanbanCardProps {
  task: KanbanTask;
  isDragging?: boolean;
  onEdit: (task: KanbanTask) => void;
  onDelete: (task: KanbanTask) => void;
  showProject?: boolean;
}

function KanbanCard({ task, isDragging, onEdit, onDelete, showProject }: KanbanCardProps) {
  return (
    <div
      className={cn(
        "bg-card border border-border rounded-lg p-3 space-y-2 shadow-sm",
        isDragging && "opacity-50 shadow-lg ring-2 ring-primary/30"
      )}
    >
      <div className="flex items-start justify-between gap-1.5">
        <span className="text-sm font-medium leading-tight line-clamp-2 flex-1">{task.title}</span>
        <div className="flex items-center gap-0.5 flex-shrink-0">
          {task.deadlineLocked && <Lock className="w-3 h-3 text-muted-foreground" />}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="p-0.5 rounded hover:bg-muted text-muted-foreground transition-colors">
                <MoreHorizontal className="w-3.5 h-3.5" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => onEdit(task)}><Pencil className="w-3.5 h-3.5 mr-2" /> Edit</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={() => onDelete(task)}>
                <Trash2 className="w-3.5 h-3.5 mr-2" /> Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className="flex items-center gap-1.5 flex-wrap">
        <PriorityBadge value={task.priority} />
        {showProject && task.projectTitle && (
          <span className="text-[10px] text-muted-foreground truncate max-w-[80px]">{task.projectTitle}</span>
        )}
        {task.dueDate && (
          <span className={cn("text-[10px]", isOverdue(task.dueDate, task.status) ? "text-destructive font-medium" : "text-muted-foreground")}>
            {formatDate(task.dueDate)}
          </span>
        )}
      </div>

      {task.assigneeName && (
        <div className="flex justify-end">
          <MemberAvatar name={task.assigneeName} color={task.assigneeColor} size="xs" />
        </div>
      )}
    </div>
  );
}

interface DraggableCardProps {
  task: KanbanTask;
  onEdit: (task: KanbanTask) => void;
  onDelete: (task: KanbanTask) => void;
  showProject?: boolean;
}

function DraggableCard({ task, onEdit, onDelete, showProject }: DraggableCardProps) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: task.id });

  return (
    <div ref={setNodeRef} {...listeners} {...attributes} className="touch-none cursor-grab active:cursor-grabbing">
      <KanbanCard task={task} isDragging={isDragging} onEdit={onEdit} onDelete={onDelete} showProject={showProject} />
    </div>
  );
}

interface DroppableColumnProps {
  status: string;
  label: string;
  headerClass: string;
  tasks: KanbanTask[];
  activeId: number | null;
  onEdit: (task: KanbanTask) => void;
  onDelete: (task: KanbanTask) => void;
  showProject?: boolean;
}

function DroppableColumn({ status, label, headerClass, tasks, activeId, onEdit, onDelete, showProject }: DroppableColumnProps) {
  const { isOver, setNodeRef } = useDroppable({ id: status });

  return (
    <div className="flex flex-col min-w-[220px] w-[220px] flex-shrink-0">
      <div className={cn("flex items-center justify-between px-3 py-2 rounded-t-lg mb-0.5", headerClass)}>
        <span className="text-xs font-semibold">{label}</span>
        <span className="text-xs font-medium opacity-70">{tasks.length}</span>
      </div>
      <div
        ref={setNodeRef}
        className={cn(
          "flex-1 rounded-b-lg p-2 space-y-2 min-h-[120px] border border-t-0 border-border transition-colors",
          isOver ? "bg-primary/5 border-primary/30" : "bg-muted/30"
        )}
      >
        <AnimatePresence>
          {tasks.map((task) => (
            <motion.div
              key={task.id}
              layout
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ duration: 0.18 }}
            >
              <DraggableCard task={task} onEdit={onEdit} onDelete={onDelete} showProject={showProject} />
            </motion.div>
          ))}
        </AnimatePresence>
        {tasks.length === 0 && (
          <div className={cn("flex items-center justify-center h-16 text-xs text-muted-foreground/60 border-2 border-dashed rounded-lg transition-colors", isOver ? "border-primary/30 text-primary/60" : "border-transparent")}>
            {isOver ? "Drop here" : ""}
          </div>
        )}
      </div>
    </div>
  );
}

interface KanbanBoardProps {
  tasks: KanbanTask[];
  onStatusChange: (taskId: number, newStatus: string) => void;
  onEdit: (task: KanbanTask) => void;
  onDelete: (task: KanbanTask) => void;
  showProject?: boolean;
}

export function KanbanBoard({ tasks, onStatusChange, onEdit, onDelete, showProject }: KanbanBoardProps) {
  const [activeId, setActiveId] = useState<number | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  );

  const activeTask = activeId !== null ? tasks.find((t) => t.id === activeId) ?? null : null;

  function handleDragStart(event: DragStartEvent) {
    setActiveId(event.active.id as number);
  }

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    setActiveId(null);
    if (!over) return;
    const taskId = active.id as number;
    const newStatus = over.id as string;
    const task = tasks.find((t) => t.id === taskId);
    if (task && task.status !== newStatus) {
      onStatusChange(taskId, newStatus);
    }
  }

  const tasksByStatus = KANBAN_COLUMNS.reduce<Record<string, KanbanTask[]>>((acc, col) => {
    acc[col.id] = tasks.filter((t) => t.status === col.id);
    return acc;
  }, {});

  return (
    <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
      <div className="flex gap-3 overflow-x-auto pb-3">
        {KANBAN_COLUMNS.map((col) => (
          <DroppableColumn
            key={col.id}
            status={col.id}
            label={col.label}
            headerClass={col.headerClass}
            tasks={tasksByStatus[col.id] ?? []}
            activeId={activeId}
            onEdit={onEdit}
            onDelete={onDelete}
            showProject={showProject}
          />
        ))}
      </div>
      <DragOverlay dropAnimation={{ duration: 180, easing: "ease-out" }}>
        {activeTask ? (
          <div className="rotate-1 opacity-95 shadow-xl w-[220px]">
            <KanbanCard task={activeTask} onEdit={() => {}} onDelete={() => {}} showProject={showProject} />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
