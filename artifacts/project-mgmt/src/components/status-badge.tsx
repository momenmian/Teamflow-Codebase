import { cn } from "@/lib/utils";
import { STATUS_COLORS, STATUS_LABELS, PRIORITY_COLORS, PRIORITY_LABELS } from "@/lib/formatters";

interface BadgeProps {
  value: string;
  className?: string;
}

export function StatusBadge({ value, className }: BadgeProps) {
  return (
    <span className={cn("inline-flex items-center px-2 py-0.5 rounded text-xs font-medium capitalize", STATUS_COLORS[value] ?? "bg-gray-100 text-gray-700", className)}>
      {STATUS_LABELS[value] ?? value}
    </span>
  );
}

export function PriorityBadge({ value, className }: BadgeProps) {
  return (
    <span className={cn("inline-flex items-center px-2 py-0.5 rounded text-xs font-medium capitalize", PRIORITY_COLORS[value] ?? "bg-gray-100 text-gray-700", className)}>
      {PRIORITY_LABELS[value] ?? value}
    </span>
  );
}
