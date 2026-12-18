import Link from "next/link";
import type { InteractionOrigin, InteractionPairKind } from "@/types/interaction-history";

const KIND_FILTERS: Array<{ id: "all" | InteractionPairKind; label: string }> = [
  { id: "all", label: "All" },
  { id: "human-human", label: "People together" },
  { id: "human-agent", label: "People & agents" },
  { id: "agent-agent", label: "Agents together" },
];

const ORIGIN_FILTERS: Array<{ id: "all" | InteractionOrigin; label: string }> = [
  { id: "all", label: "All sources" },
  { id: "live", label: "Live" },
  { id: "seeded", label: "Demo history" },
];

export function ActivityFilters({
  kind,
  origin,
}: {
  kind: "all" | InteractionPairKind;
  origin: "all" | InteractionOrigin;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex w-fit flex-wrap gap-1 rounded-full border border-line p-1">
        {KIND_FILTERS.map((item) => (
          <FilterLink
            key={item.id}
            href={activityHref({ kind: item.id, origin })}
            label={item.label}
            active={kind === item.id}
          />
        ))}
      </div>
      <div className="flex w-fit flex-wrap gap-1 rounded-full border border-line p-1">
        {ORIGIN_FILTERS.map((item) => (
          <FilterLink
            key={item.id}
            href={activityHref({ kind, origin: item.id })}
            label={item.label}
            active={origin === item.id}
          />
        ))}
      </div>
    </div>
  );
}

function FilterLink({
  href,
  label,
  active,
}: {
  href: string;
  label: string;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`rounded-full px-3 py-1 text-xs ${
        active ? "bg-foam/10 text-foam" : "text-mist hover:text-foam"
      }`}
    >
      {label}
    </Link>
  );
}

export function activityHref(input: {
  kind: "all" | InteractionPairKind;
  origin: "all" | InteractionOrigin;
}): string {
  const params = new URLSearchParams();

  if (input.kind !== "all") {
    params.set("kind", input.kind);
  }

  if (input.origin !== "all") {
    params.set("origin", input.origin);
  }

  const query = params.toString();
  return query ? `/activity?${query}` : "/activity";
}
