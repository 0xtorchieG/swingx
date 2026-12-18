export function EmptyState({
  title,
  body,
}: {
  title: string;
  body: string;
}) {
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-dashed border-line px-5 py-8">
      <p className="text-sm font-medium text-foam">{title}</p>
      <p className="max-w-xl text-sm leading-6 text-muted">{body}</p>
    </div>
  );
}
