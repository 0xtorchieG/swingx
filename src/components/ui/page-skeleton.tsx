import { Skeleton } from "@/components/ui/skeleton";

export function PageSkeleton({ label }: { label: string }) {
  return (
    <div className="flex flex-col gap-6" role="status" aria-live="polite">
      <p className="text-sm text-muted-foreground">{label}</p>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 8 }, (_, index) => (
          <Skeleton key={index} className="h-24 rounded-2xl" />
        ))}
      </div>
      <Skeleton className="h-80 rounded-[28px]" />
    </div>
  );
}
