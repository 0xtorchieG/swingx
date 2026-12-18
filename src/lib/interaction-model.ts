import type {
  InteractionConnection,
  InteractionEvent as InteractionViewEvent,
  InteractionObjective,
  InteractionOrigin,
  InteractionPairKind,
  InteractionParticipant,
} from "@/types/interaction-history";
import type {
  InteractionActorRef,
  InteractionEvent as ContractEvent,
} from "@/types/organizational-context";

const TECHNICAL_LABEL = /^[a-z]+[._][a-z0-9._-]+$/i;

const STEP_SUMMARIES: Record<string, { default: string; rowing: string }> = {
  "coordinator-brief": {
    default: "Organization Coordinator prepared a brief of who can help.",
    rowing:
      "Organization Coordinator prepared a brief of who can help with the rowing day.",
  },
  "event-plan": {
    default: "Event Planner identified members available for the event.",
    rowing: "Event Planner identified members available for the rowing day.",
  },
  "communications-draft": {
    default: "Communications Agent prepared an invitation.",
    rowing: "Communications Agent prepared an invitation for prospective members.",
  },
  "coordinator-synthesis": {
    default: "Organization Coordinator brought the team's recommendations together.",
    rowing: "Organization Coordinator brought the team's recommendations together.",
  },
};

const ACTIVITY_SUMMARIES: Record<
  string,
  (objective: string | null) => string
> = {
  "collaboration.started": (objective) =>
    objective
      ? `The club asked the agents to ${asWorkPhrase(objective)}.`
      : "The club asked the agents to start shared work.",
  "collaboration.completed": (objective) =>
    objective
      ? `The team brought a shared plan together for ${asTopic(objective)}.`
      : "The team brought a shared plan together.",
  "collaboration.failed": (objective) =>
    objective
      ? `Shared work paused while planning ${asTopic(objective)}.`
      : "Shared work paused before a plan was ready.",
};

const TOOL_PHRASES: Record<string, string> = {
  find_members_available: "looked up who is available",
  find_members_for_event_requirement: "looked up who could help with the event",
  get_member_availability: "checked when people can take part",
  get_member_profile: "looked up a member",
  search_members: "searched the club directory",
  list_groups: "reviewed the club's groups",
  get_group_details: "looked at a group in more detail",
  get_group_members: "looked up who belongs to a group",
  list_organizational_roles: "reviewed club roles",
  list_expertise_distribution: "reviewed the club's expertise",
  find_members_with_expertise: "looked up people with a skill",
  find_people_sharing_interest: "looked up people who share an interest",
  get_social_graph_summary: "read how the club is connected",
  identify_highly_connected_members: "looked up well-connected members",
  get_relationships_for_person: "looked up someone's ties in the club",
  find_mutual_connections: "looked up shared connections",
  get_immediate_network: "looked up someone's close network",
  get_organization_overview: "read the club overview",
  get_organization_statistics: "read the club's current numbers",
  list_goals: "reviewed shared goals",
  list_initiatives: "reviewed current initiatives",
  list_open_tasks: "reviewed open work",
  list_recent_activities: "read recent club activity",
};

export function isTechnicalLabel(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) {
    return true;
  }

  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    return true;
  }

  if (looksLikeModelDump(trimmed)) {
    return true;
  }

  return TECHNICAL_LABEL.test(trimmed) || /^[a-z0-9]+(?:[._-][a-z0-9]+)+$/i.test(trimmed);
}

export function looksLikeModelDump(value: string): boolean {
  const trimmed = value.trim();
  return (
    trimmed === "Persisted without tool calls." ||
    trimmed.startsWith("##") ||
    trimmed.startsWith("Shared organizational objective:") ||
    trimmed.includes("## Verified facts") ||
    trimmed.includes("**Organize an introductory")
  );
}

export function pairKindFromActors(
  source: InteractionActorRef | null,
  target: InteractionActorRef | null,
): InteractionPairKind | null {
  if (!source || !target || source.actorId === target.actorId) {
    return null;
  }

  const humans = [source, target].filter((actor) => actor.actorType === "human").length;
  const agents = [source, target].filter((actor) => actor.actorType === "agent").length;

  if (humans >= 1 && agents >= 1) {
    return "human-agent";
  }

  if (humans === 2) {
    return "human-human";
  }

  if (agents === 2) {
    return "agent-agent";
  }

  return null;
}

export function pairKindFromParticipants(
  participants: readonly InteractionParticipant[],
): InteractionPairKind | null {
  const humans = participants.filter((participant) => participant.actorType === "human").length;
  const agents = participants.filter((participant) => participant.actorType === "agent").length;

  if (humans >= 1 && agents >= 1) {
    return "human-agent";
  }

  if (humans >= 2 && agents === 0) {
    return "human-human";
  }

  if (agents >= 2 && humans === 0) {
    return "agent-agent";
  }

  return null;
}

export function connectionIdFor(leftActorId: string, rightActorId: string): string {
  return [leftActorId, rightActorId].sort().join("::");
}

export function viewEventFromContract(
  event: ContractEvent,
  lookup: ReadonlyMap<string, InteractionParticipant>,
  objectiveById: ReadonlyMap<string, InteractionObjective>,
): InteractionViewEvent {
  const participants = [event.sourceActor, event.targetActor]
    .filter((actor): actor is InteractionActorRef => actor !== null)
    .map((actor) => participantFromRef(actor, lookup));

  return {
    id: event.id,
    summary: describeInteraction({
      summary: event.description,
      activityType: event.eventType,
      actorName: participants[0]?.displayName ?? null,
      objectiveTitle:
        (event.collaborationId
          ? objectiveById.get(event.collaborationId)?.title
          : null) ??
        (event.initiativeId ? objectiveById.get(event.initiativeId)?.title : null),
    }),
    occurredAt: event.occurredAt,
    pairKind: pairKindFromActors(event.sourceActor, event.targetActor),
    origin: event.isSeededDemoHistory ? "seeded" : "live",
    participants,
    relatedObjective:
      (event.collaborationId ? objectiveById.get(event.collaborationId) : undefined) ??
      (event.initiativeId ? objectiveById.get(event.initiativeId) : undefined) ??
      null,
  };
}

function participantFromRef(
  actor: InteractionActorRef,
  lookup: ReadonlyMap<string, InteractionParticipant>,
): InteractionParticipant {
  const known = lookup.get(actor.actorId);
  if (known) {
    return known;
  }

  return {
    actorId: actor.actorId,
    actorType: actor.actorType,
    displayName: actor.actorType === "agent" ? "Agent" : "Member",
    personId: actor.actorType === "human" ? actor.actorId : null,
    agentId: actor.actorType === "agent" ? actor.actorId : null,
  };
}

export function deriveInteractionConnections(
  events: readonly InteractionViewEvent[],
): InteractionConnection[] {
  const connections = new Map<string, InteractionConnection>();

  for (const event of events) {
    const actors = uniqueParticipants(event.participants);

    for (let index = 0; index < actors.length; index += 1) {
      for (let other = index + 1; other < actors.length; other += 1) {
        const source = actors[index];
        const target = actors[other];
        if (!source || !target) {
          continue;
        }

        const pairKind = pairKindFromParticipants([source, target]);
        if (!pairKind) {
          continue;
        }

        const id = connectionIdFor(source.actorId, target.actorId);
        const current = connections.get(id);
        const newer =
          !current || Date.parse(event.occurredAt) >= Date.parse(current.lastOccurredAt);

        connections.set(id, {
          id,
          sourceActorId: source.actorId < target.actorId ? source.actorId : target.actorId,
          targetActorId: source.actorId < target.actorId ? target.actorId : source.actorId,
          pairKind,
          eventCount: (current?.eventCount ?? 0) + 1,
          lastOccurredAt: newer ? event.occurredAt : current.lastOccurredAt,
          lastEventId: newer ? event.id : current.lastEventId,
        });
      }
    }
  }

  return [...connections.values()].sort((left, right) =>
    right.lastOccurredAt.localeCompare(left.lastOccurredAt),
  );
}

export function eventsForConnection(
  events: readonly InteractionViewEvent[],
  connection: InteractionConnection,
): InteractionViewEvent[] {
  return events.filter((event) => {
    const ids = new Set(event.participants.map((participant) => participant.actorId));
    return ids.has(connection.sourceActorId) && ids.has(connection.targetActorId);
  });
}

export function eventsForActor(
  events: readonly InteractionViewEvent[],
  actorId: string,
): InteractionViewEvent[] {
  return events.filter((event) =>
    event.participants.some(
      (participant) =>
        participant.actorId === actorId ||
        participant.personId === actorId ||
        participant.agentId === actorId,
    ),
  );
}

export function filterEvents(
  events: readonly InteractionViewEvent[],
  input: {
    pairKind?: InteractionPairKind | "all";
    origin?: InteractionOrigin | "all";
  },
): InteractionViewEvent[] {
  return events.filter((event) => {
    if (input.pairKind && input.pairKind !== "all") {
      if (event.pairKind !== input.pairKind) {
        return false;
      }
    }

    if (input.origin && input.origin !== "all" && event.origin !== input.origin) {
      return false;
    }

    return true;
  });
}

export function originFromMetadata(
  metadata: Record<string, unknown> | null | undefined,
  fallback: InteractionOrigin = "live",
): InteractionOrigin {
  if (!metadata) {
    return fallback;
  }

  const origin = metadata.origin ?? metadata.source ?? metadata.historyKind;

  if (origin === "seeded" || origin === "demo" || origin === "seed") {
    return "seeded";
  }

  if (origin === "live" || origin === "execution") {
    return "live";
  }

  if (metadata.isDemo === true || metadata.seeded === true) {
    return "seeded";
  }

  if (typeof metadata.summary === "string" && originHintFromText(metadata.summary)) {
    return "seeded";
  }

  return fallback;
}

export function originHintFromText(value: string | null | undefined): InteractionOrigin | null {
  if (!value) {
    return null;
  }

  return /demo history|seeded demo|\bseeded\b/i.test(value) ? "seeded" : null;
}

export function participantsFromUnknown(
  value: unknown,
): InteractionParticipant[] | null {
  if (!Array.isArray(value) || value.length === 0) {
    return null;
  }

  const participants: InteractionParticipant[] = [];

  for (const item of value) {
    if (!item || typeof item !== "object") {
      return null;
    }

    const record = item as Record<string, unknown>;
    const actorId = typeof record.actorId === "string" ? record.actorId : null;
    const actorType = record.actorType === "human" || record.actorType === "agent"
      ? record.actorType
      : null;
    const displayName = typeof record.displayName === "string" ? record.displayName : null;

    if (!actorId || !actorType || !displayName) {
      return null;
    }

    participants.push({
      actorId,
      actorType,
      displayName,
      personId: typeof record.personId === "string" ? record.personId : null,
      agentId: typeof record.agentId === "string" ? record.agentId : null,
    });
  }

  return participants.length > 0 ? participants : null;
}

export function objectiveFromUnknown(value: unknown): InteractionObjective | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  const record = value as Record<string, unknown>;
  const id = typeof record.id === "string" ? record.id : null;
  const title = typeof record.title === "string" ? record.title : null;
  const kind =
    record.kind === "collaboration" ||
    record.kind === "initiative" ||
    record.kind === "goal"
      ? record.kind
      : "collaboration";

  if (!id || !title) {
    return null;
  }

  return { id, title, kind };
}

export function describeInteraction(input: {
  summary: string;
  activityType?: string | null;
  stepKey?: string | null;
  toolName?: string | null;
  actorName?: string | null;
  objectiveTitle?: string | null;
}): string {
  const objective = input.objectiveTitle?.trim() || null;
  const rowing = isRowingObjective(objective);
  const stepKey = input.stepKey?.trim() || null;

  if (stepKey && STEP_SUMMARIES[stepKey]) {
    return rowing ? STEP_SUMMARIES[stepKey].rowing : STEP_SUMMARIES[stepKey].default;
  }

  const activityType = input.activityType?.trim() || null;
  if (activityType && ACTIVITY_SUMMARIES[activityType]) {
    return ACTIVITY_SUMMARIES[activityType](objective);
  }

  const summary = input.summary.replace(/\s+/g, " ").trim();
  if (summary && !isTechnicalLabel(summary) && !looksLikeRawActivity(summary, activityType)) {
    return ensureSentence(rewriteKnownSummary(summary, objective));
  }

  const toolName = input.toolName?.trim() || null;
  if (toolName && TOOL_PHRASES[toolName]) {
    const actor = input.actorName?.trim() || "An agent";
    return `${actor} ${TOOL_PHRASES[toolName]}.`;
  }

  if (looksLikeModelDump(summary) && input.actorName && objective) {
    return isRowingObjective(objective)
      ? `${input.actorName} contributed to the rowing-day plan.`
      : `${input.actorName} contributed to the shared plan.`;
  }

  if (looksLikeModelDump(summary) && input.actorName) {
    return `${input.actorName} contributed to shared work.`;
  }

  if (input.actorName && objective) {
    return `${input.actorName} contributed to ${asTopic(objective)}.`;
  }

  if (input.actorName) {
    return `${input.actorName} contributed to shared work.`;
  }

  if (summary) {
    return ensureSentence(summary);
  }

  return "A contribution was recorded.";
}

export function describeHandoff(
  fromName: string,
  toName: string,
  objectiveTitle: string | null,
): string {
  if (isRowingObjective(objectiveTitle)) {
    return `${toName} continued the rowing-day plan from ${fromName}.`;
  }

  return `${toName} continued from ${fromName}'s work.`;
}

export function pairKindLabel(kind: InteractionPairKind): string {
  switch (kind) {
    case "human-human":
      return "People together";
    case "human-agent":
      return "People & agents";
    case "agent-agent":
      return "Agents together";
  }
}

export function originLabel(origin: InteractionOrigin): string {
  return origin === "seeded" ? "Demo history" : "Live";
}

export function enrichInteractionHistory(
  history: {
    events: InteractionViewEvent[];
    connections: InteractionConnection[];
  },
  lookup: ReadonlyMap<string, InteractionParticipant>,
): { events: InteractionViewEvent[]; connections: InteractionConnection[] } {
  const events = history.events.map((event) => {
    const participants = event.participants.map((participant) => {
      const known =
        lookup.get(participant.actorId) ??
        (participant.agentId ? lookup.get(participant.agentId) : undefined) ??
        (participant.personId ? lookup.get(participant.personId) : undefined);

      return known ?? participant;
    });

    return {
      ...event,
      participants,
      pairKind: event.pairKind ?? pairKindFromParticipants(participants),
    };
  });

  return {
    events,
    connections: deriveInteractionConnections(events),
  };
}

export function participantLookup(input: {
  profiles?: Array<{
    member: {
      actorId: string | null;
      personId: string;
      displayName: string;
    };
  }>;
  members?: Array<{
    actorId: string | null;
    personId: string;
    displayName: string;
  }>;
  agents: Array<{
    actorId: string;
    agentId: string;
    name: string;
  }>;
}): Map<string, InteractionParticipant> {
  const lookup = new Map<string, InteractionParticipant>();
  const humans = [
    ...(input.profiles ?? []).map((profile) => profile.member),
    ...(input.members ?? []),
  ];

  for (const member of humans) {
    if (!member.actorId) {
      continue;
    }

    const participant: InteractionParticipant = {
      actorId: member.actorId,
      actorType: "human",
      displayName: member.displayName,
      personId: member.personId,
      agentId: null,
    };
    lookup.set(member.actorId, participant);
    lookup.set(member.personId, participant);
  }

  for (const agent of input.agents) {
    const participant: InteractionParticipant = {
      actorId: agent.actorId,
      actorType: "agent",
      displayName: agent.name,
      personId: null,
      agentId: agent.agentId,
    };
    lookup.set(agent.actorId, participant);
    lookup.set(agent.agentId, participant);
  }

  return lookup;
}

function uniqueParticipants(
  participants: readonly InteractionParticipant[],
): InteractionParticipant[] {
  const seen = new Set<string>();
  const unique: InteractionParticipant[] = [];

  for (const participant of participants) {
    if (seen.has(participant.actorId)) {
      continue;
    }

    seen.add(participant.actorId);
    unique.push(participant);
  }

  return unique;
}

function isRowingObjective(value: string | null): boolean {
  return Boolean(value && /rowing/i.test(value));
}

function cleanObjective(value: string): string {
  return value.replace(/\s+/g, " ").trim().replace(/[.:]+$/, "");
}

function asWorkPhrase(value: string): string {
  const rest = cleanObjective(value).replace(/^help us /i, "");
  if (/^(organize|plan|prepare|welcome|run|host|coordinate|draft|invite)/i.test(rest)) {
    return rest.charAt(0).toLowerCase() + rest.slice(1);
  }

  return `work on ${asTopic(rest)}`;
}

function asTopic(value: string): string {
  const rest = cleanObjective(value).replace(/^help us /i, "");
  return rest.charAt(0).toLowerCase() + rest.slice(1);
}

function looksLikeRawActivity(summary: string, activityType: string | null): boolean {
  if (activityType && summary.toLowerCase().startsWith(activityType.toLowerCase())) {
    return true;
  }

  return /^(Started a collaboration|Completed collaboration|Collaboration paused)/i.test(
    summary,
  );
}

function rewriteKnownSummary(summary: string, objective: string | null): string {
  const started = summary.match(/^Started a collaboration:\s*(.+)$/i);
  if (started?.[1]) {
    return ACTIVITY_SUMMARIES["collaboration.started"](started[1]);
  }

  const completed = summary.match(/^Completed collaboration:\s*(.+)$/i);
  if (completed) {
    return ACTIVITY_SUMMARIES["collaboration.completed"](objective ?? completed[1]);
  }

  return summary;
}

function ensureSentence(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) {
    return trimmed;
  }

  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}
