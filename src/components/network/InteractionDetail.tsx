import Link from "next/link";
import { AgentMark, resolveAgentCharacter } from "@/components/agents/characters/agent-character";
import { PersonAvatar } from "@/components/people/PersonAvatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { originLabel, pairKindLabel } from "@/lib/interaction-model";
import type {
  InteractionConnection,
  InteractionEvent,
  InteractionParticipant,
} from "@/types/interaction-history";
import type { AgentParticipant, MemberProfile } from "@/types/organizational-context";

export function InteractionDetail({
  connection,
  focus,
  events,
  onClose,
}: {
  connection: InteractionConnection | null;
  focus: InteractionParticipant | null;
  events: InteractionEvent[];
  onClose: () => void;
}) {
  if (connection) {
    return (
      <aside className="panel flex h-full flex-col gap-5 overflow-y-auto rounded-[28px] p-6">
        <Header
          eyebrow={pairKindLabel(connection.pairKind)}
          title="Shared work"
          onClose={onClose}
        />
        <p className="text-sm leading-6 text-mist">
          {connection.eventCount === 1
            ? "One recorded contribution connects these participants."
            : `${connection.eventCount} recorded contributions connect these participants.`}
          {" "}
          This is work that happened, not a lasting social tie.
        </p>
        <EventList events={events} />
      </aside>
    );
  }

  if (focus) {
    return (
      <aside className="panel flex h-full flex-col gap-5 overflow-y-auto rounded-[28px] p-6">
        <Header
          eyebrow={focus.actorType === "agent" ? "Agent" : "Person"}
          title={focus.displayName}
          onClose={onClose}
        />
        <ParticipantRow participant={focus} />
        {focus.personId ? (
          <Link href={`/people/${focus.personId}`} className="text-sm text-teal hover:text-foam">
            Open profile
          </Link>
        ) : focus.agentId ? (
          <Link href="/agents" className="text-sm text-teal hover:text-foam">
            Open agents
          </Link>
        ) : null}
        <section>
          <h3 className="text-xs uppercase tracking-[0.18em] text-muted-foreground">
            Recent contributions
          </h3>
          {events.length > 0 ? (
            <EventList events={events} />
          ) : (
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              No shared work is recorded for {focus.displayName} yet.
            </p>
          )}
        </section>
      </aside>
    );
  }

  return (
    <aside className="panel rounded-[28px] p-6">
      <p className="text-[11px] uppercase tracking-[0.2em] text-teal">Shared work</p>
      <h2 className="mt-2 text-xl font-semibold tracking-tight">How the club actually works</h2>
      <p className="mt-3 text-sm leading-6 text-mist">
        These lines are contributions, not friendships. Choose a person, an
        agent, or a connection to see what happened, who took part, and which
        objective it served.
      </p>
    </aside>
  );
}

export function participantFromSelection(input: {
  actorId: string | null;
  profiles: MemberProfile[];
  agents: AgentParticipant[];
}): InteractionParticipant | null {
  if (!input.actorId) {
    return null;
  }

  const profile = input.profiles.find((item) => item.member.actorId === input.actorId);
  if (profile?.member.actorId) {
    return {
      actorId: profile.member.actorId,
      actorType: "human",
      displayName: profile.member.displayName,
      personId: profile.member.personId,
      agentId: null,
    };
  }

  const agent = input.agents.find((item) => item.actorId === input.actorId);
  if (agent) {
    return {
      actorId: agent.actorId,
      actorType: "agent",
      displayName: agent.name,
      personId: null,
      agentId: agent.agentId,
    };
  }

  return null;
}

function Header({
  eyebrow,
  title,
  onClose,
}: {
  eyebrow: string;
  title: string;
  onClose: () => void;
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div>
        <p className="text-[11px] uppercase tracking-[0.2em] text-teal">{eyebrow}</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight">{title}</h2>
      </div>
      <Button type="button" variant="outline" size="sm" onClick={onClose}>
        Clear
      </Button>
    </div>
  );
}

function EventList({ events }: { events: InteractionEvent[] }) {
  return (
    <ol className="flex flex-col">
      {events.map((item) => (
        <li key={item.id} className="border-t border-border py-3">
          <p className="text-sm leading-6 text-foam">{item.summary}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Badge variant="outline">{originLabel(item.origin)}</Badge>
            {item.pairKind ? (
              <Badge variant="outline">{pairKindLabel(item.pairKind)}</Badge>
            ) : null}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            {item.participants.map((participant) => participant.displayName).join(" · ")}
            {" · "}
            {formatStamp(item.occurredAt)}
          </p>
          {item.relatedObjective ? (
            <p className="mt-1 text-xs leading-5 text-mist">
              Related to {item.relatedObjective.title}
            </p>
          ) : null}
        </li>
      ))}
    </ol>
  );
}

function ParticipantRow({ participant }: { participant: InteractionParticipant }) {
  if (participant.actorType === "agent") {
    return (
      <div className="flex items-center gap-3">
        <svg width="40" height="40" viewBox="0 0 120 120" aria-hidden="true">
          <AgentMark
            character={resolveAgentCharacter({
              name: participant.displayName,
            })}
          />
        </svg>
        <p className="text-sm text-mist">AI participant in the club</p>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3">
      <PersonAvatar name={participant.displayName} />
      <p className="text-sm text-mist">Human member</p>
    </div>
  );
}

function formatStamp(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}
