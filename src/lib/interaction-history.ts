import "server-only";

/**
 * Ticket 11 loader for the Ticket 10 interaction-history contract.
 *
 * Preferred source: `listInteractionHistory` from `@/services`. Until that
 * export lands on this UI branch, this adapter maps `activities`,
 * collaborations and agent runs onto the same contract. It does not invent
 * events or persist a second interaction model.
 */

import {
  getCollaborationById,
  listAllOrganizationMembers,
  listCollaborations,
  listOrganizationalAgents,
  listRecentActivities,
  listRecentAgentRuns,
} from "@/services";
import { catalogEntryFor } from "@/agents/organizational/catalog";
import type { CollaborationRecord, CollaborationStepRecord } from "@/types/collaboration";
import type {
  InteractionHistory,
  InteractionObjective,
  InteractionParticipant,
} from "@/types/interaction-history";
import type {
  AgentParticipant,
  AgentRunSummary,
  InteractionEvent as ContractEvent,
} from "@/types/organizational-context";
import {
  activityRecordToInteraction,
  isInteractionHistoryPage,
  toInteractionEvent,
} from "./interaction-contract";
import {
  deriveInteractionConnections,
  describeHandoff,
  describeInteraction,
  originHintFromText,
  participantLookup,
  viewEventFromContract,
} from "./interaction-model";

const HISTORY_LIMIT = 100;
const COLLABORATION_LIMIT = 20;
const RUNS_PER_AGENT = 12;

export async function loadInteractionHistory(): Promise<InteractionHistory> {
  const [agents, members, collaborationSummaries] = await Promise.all([
    listOrganizationalAgents(),
    listAllOrganizationMembers(),
    listCollaborations(),
  ]);
  const collaborations = (
    await Promise.all(
      collaborationSummaries
        .slice(0, COLLABORATION_LIMIT)
        .map((item) => getCollaborationById(item.id)),
    )
  ).filter((item): item is CollaborationRecord => item !== null);
  const lookup = participantLookup({ members, agents });
  const objectiveById = objectivesFromCollaborations(collaborations);

  const fromTicket10 = await loadTicket10Events();
  const contractEvents =
    fromTicket10 ?? (await loadFallbackContractEvents(collaborations, agents, lookup));

  const events = contractEvents.map((event) =>
    viewEventFromContract(event, lookup, objectiveById),
  );

  return {
    events: events.sort((left, right) => right.occurredAt.localeCompare(left.occurredAt)),
    connections: deriveInteractionConnections(events),
  };
}

async function loadTicket10Events(): Promise<ContractEvent[] | null> {
  const services = (await import("@/services")) as Record<string, unknown>;
  const candidate = services.listInteractionHistory ?? services.getInteractionHistory;

  if (typeof candidate !== "function") {
    return null;
  }

  const result: unknown = await candidate({ limit: HISTORY_LIMIT });
  if (!isInteractionHistoryPage(result)) {
    return null;
  }

  return result.items;
}

async function loadFallbackContractEvents(
  collaborations: CollaborationRecord[],
  agents: AgentParticipant[],
  lookup: Map<string, InteractionParticipant>,
): Promise<ContractEvent[]> {
  const [activities, runLists] = await Promise.all([
    listRecentActivities({ limit: HISTORY_LIMIT }),
    Promise.all(
      agents.map(async (agent) => {
        const runs = await listRecentAgentRuns(agent.agentId, RUNS_PER_AGENT);
        return [agent.agentId, runs] as const;
      }),
    ),
  ]);
  const runsByAgentId = new Map(runLists);

  const coveredRunIds = new Set<string>();
  const events: ContractEvent[] = [];

  for (const collaboration of collaborations) {
    events.push(
      ...contractEventsFromCollaboration(collaboration, agents, lookup, coveredRunIds),
    );
  }

  for (const activity of activities.items) {
    if (activity.entityType === "collaboration" && activity.entityId) {
      const expanded = collaborations.some((item) => item.id === activity.entityId);
      if (expanded && activity.activityType.startsWith("collaboration.")) {
        continue;
      }
    }

    events.push(activityRecordToInteraction(activity));
  }

  for (const agent of agents) {
    const runs = runsByAgentId.get(agent.agentId) ?? [];
    for (const run of runs) {
      if (coveredRunIds.has(run.id) || run.status === "queued" || run.status === "running") {
        continue;
      }

      events.push(contractEventFromAgentRun(agent, run));
    }
  }

  return events;
}

function contractEventsFromCollaboration(
  collaboration: CollaborationRecord,
  agents: AgentParticipant[],
  lookup: Map<string, InteractionParticipant>,
  coveredRunIds: Set<string>,
): ContractEvent[] {
  const seeded = originHintFromText(collaboration.objective) === "seeded";
  const steps = [...collaboration.steps]
    .filter((step) => step.status !== "pending" && step.status !== "skipped")
    .sort((left, right) => left.stepIndex - right.stepIndex);
  const events: ContractEvent[] = [];
  let previous: { step: CollaborationStepRecord; participant: InteractionParticipant } | null =
    null;

  for (const step of steps) {
    const participant = participantForDefinition(step.agentDefinitionId, agents, lookup);
    if (!participant) {
      continue;
    }

    if (step.agentRunId) {
      coveredRunIds.add(step.agentRunId);
    }

    const occurredAt = step.completedAt ?? step.startedAt ?? step.createdAt;
    events.push({
      id: step.id,
      occurredAt,
      eventType: "collaboration.step_completed",
      sourceActor: { actorType: "agent", actorId: participant.actorId },
      targetActor: null,
      initiativeId: collaboration.initiative?.id ?? null,
      collaborationId: collaboration.id,
      description: describeInteraction({
        summary: step.title,
        stepKey: step.stepKey,
        actorName: participant.displayName,
        objectiveTitle: collaboration.objective,
      }),
      isSeededDemoHistory: seeded,
      isSimulated: seeded,
    });

    if (previous && previous.participant.actorId !== participant.actorId) {
      events.push({
        id: `handoff:${previous.step.id}:${step.id}`,
        occurredAt,
        eventType: "collaboration.step_completed",
        sourceActor: {
          actorType: "agent",
          actorId: previous.participant.actorId,
        },
        targetActor: { actorType: "agent", actorId: participant.actorId },
        initiativeId: collaboration.initiative?.id ?? null,
        collaborationId: collaboration.id,
        description: describeHandoff(
          previous.participant.displayName,
          participant.displayName,
          collaboration.objective,
        ),
        isSeededDemoHistory: seeded,
        isSimulated: seeded,
      });
    }

    previous = { step, participant };
  }

  return events;
}

function contractEventFromAgentRun(
  agent: AgentParticipant,
  run: AgentRunSummary,
): ContractEvent {
  return toInteractionEvent({
    id: run.id,
    actorType: "agent",
    actorId: agent.actorId,
    activityType: "agent.responded",
    summary: describeInteraction({
      summary: run.responsePreview ?? run.inputPreview ?? agent.name,
      toolName: run.toolName,
      actorName: agent.name,
    }),
    entityType: null,
    entityId: null,
    metadata: {},
    createdAt: run.completedAt ?? run.startedAt,
  });
}

function participantForDefinition(
  definitionId: string,
  agents: AgentParticipant[],
  lookup: Map<string, InteractionParticipant>,
): InteractionParticipant | null {
  const agent = agents.find((item) => item.definitionId === definitionId);
  if (agent) {
    return (
      lookup.get(agent.actorId) ?? {
        actorId: agent.actorId,
        actorType: "agent",
        displayName: agent.name,
        personId: null,
        agentId: agent.agentId,
      }
    );
  }

  const catalog = catalogEntryFor(definitionId);
  if (!catalog) {
    return null;
  }

  for (const participant of lookup.values()) {
    if (participant.displayName === catalog.name) {
      return participant;
    }
  }

  return {
    actorId: definitionId,
    actorType: "agent",
    displayName: catalog.name,
    personId: null,
    agentId: null,
  };
}

function objectivesFromCollaborations(
  collaborations: CollaborationRecord[],
): Map<string, InteractionObjective> {
  const objectives = new Map<string, InteractionObjective>();

  for (const collaboration of collaborations) {
    objectives.set(collaboration.id, {
      id: collaboration.id,
      title: collaboration.objective,
      kind: "collaboration",
    });
    if (collaboration.initiative) {
      objectives.set(collaboration.initiative.id, {
        id: collaboration.initiative.id,
        title: collaboration.initiative.title,
        kind: "initiative",
      });
    }
  }

  return objectives;
}
