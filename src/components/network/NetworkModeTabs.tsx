import Link from "next/link";

export type NetworkView = "relationships" | "interactions";

export function NetworkModeTabs({
  view,
  personId,
  agentId,
}: {
  view: NetworkView;
  personId?: string | null;
  agentId?: string | null;
}) {
  return (
    <div className="flex w-fit flex-wrap gap-1 rounded-full border border-line p-1">
      <ModeLink
        href={networkHref({ view: "relationships", personId, agentId })}
        active={view === "relationships"}
      >
        Relationships
      </ModeLink>
      <ModeLink
        href={networkHref({ view: "interactions", personId, agentId })}
        active={view === "interactions"}
      >
        Shared work
      </ModeLink>
    </div>
  );
}

function ModeLink({
  href,
  active,
  children,
}: {
  href: string;
  active: boolean;
  children: string;
}) {
  return (
    <Link
      href={href}
      className={`rounded-full px-3 py-1 text-sm ${
        active ? "bg-foam/10 text-foam" : "text-mist hover:text-foam"
      }`}
    >
      {children}
    </Link>
  );
}

export function networkHref(input: {
  view: NetworkView;
  kind?: string | null;
  personId?: string | null;
  agentId?: string | null;
  connectionId?: string | null;
}): string {
  const params = new URLSearchParams();

  if (input.view === "interactions") {
    params.set("view", "interactions");
  }

  if (input.kind && input.kind !== "all") {
    params.set("kind", input.kind);
  }

  if (input.personId) {
    params.set("person", input.personId);
  }

  if (input.agentId) {
    params.set("agent", input.agentId);
  }

  if (input.connectionId) {
    params.set("connection", input.connectionId);
  }

  const query = params.toString();
  return query ? `/network?${query}` : "/network";
}
