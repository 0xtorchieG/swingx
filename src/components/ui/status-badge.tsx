import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const TONE: Record<string, string> = {
  completed: "border-success/30 bg-success/15 text-success",
  active: "border-success/30 bg-success/15 text-success",
  running: "border-warning/40 bg-warning/15 text-warning",
  failed: "border-destructive/40 bg-destructive/15 text-destructive",
  error: "border-destructive/40 bg-destructive/15 text-destructive",
  cancelled: "border-border bg-muted text-muted-foreground",
  skipped: "border-border bg-muted text-muted-foreground",
  pending: "border-border bg-muted text-muted-foreground",
  draft: "border-border bg-muted text-muted-foreground",
  planned: "border-primary/30 bg-primary/10 text-primary",
  proposed: "border-dashed border-sand/70 bg-transparent text-sand",
  inactive: "border-coral/40 bg-coral/10 text-coral",
  invited: "border-primary/30 bg-primary/10 text-primary",
  paused: "border-warning/40 bg-warning/15 text-warning",
};

export function StatusBadge({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  const label = status.replaceAll("_", " ");

  return (
    <Badge
      variant="outline"
      className={cn("uppercase tracking-[0.14em]", TONE[status] ?? "text-muted-foreground", className)}
    >
      {label}
    </Badge>
  );
}
