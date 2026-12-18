export function PageSkeleton({ label }: { label: string }) {
  return (
    <div className="flex flex-col gap-6" role="status" aria-live="polite">
      <p className="text-sm text-muted">{label}</p>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 8 }, (_, index) => (
          <div
            key={index}
            className="h-24 animate-pulse rounded-2xl border border-line bg-ocean-900/60"
          />
        ))}
      </div>
      <div className="h-80 animate-pulse rounded-[28px] border border-line bg-ocean-900/50" />
    </div>
  );
}
