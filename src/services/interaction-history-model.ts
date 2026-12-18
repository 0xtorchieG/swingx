import type { ParticipantType } from "@/types/organization";
import type {
  ActivityRecord,
  InteractionActorRef,
  InteractionEvent,
} from "@/types/organizational-context";

export const DEMO_SEED_SOURCE = "demo_seed";

export const INTERACTION_EVENT_TYPES = [
  "initiative.opened",
  "human.requested",
  "expertise.identified",
  "availability.researched",
  "contribution.added",
  "responsibility.proposed",
  "collaboration.started",
  "collaboration.step_completed",
  "collaboration.completed",
  "artifact.produced",
  "work_item.proposed",
  "communications.drafted",
  "coordination.consolidated",
  "proposal.reviewed",
  "agent.responded",
] as const;

export type InteractionEventType = (typeof INTERACTION_EVENT_TYPES)[number];

export interface InteractionActivityRow {
  id: string;
  actorType: ParticipantType;
  actorId: string | null;
  activityType: string;
  summary: string;
  entityType: string | null;
  entityId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

function asObject(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }

  return {};
}

function asString(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function asBoolean(value: unknown): boolean {
  return value === true;
}

function asActorType(value: unknown): ParticipantType | null {
  return value === "human" || value === "agent" ? value : null;
}

function actorRef(
  actorType: ParticipantType | null,
  actorId: string | null,
): InteractionActorRef | null {
  if (!actorType || !actorId) {
    return null;
  }

  return { actorType, actorId };
}

export function isSeededDemoMetadata(metadata: unknown): boolean {
  const record = asObject(metadata);
  return asBoolean(record.seeded) || asString(record.source) === DEMO_SEED_SOURCE;
}

export function isSimulatedMetadata(metadata: unknown): boolean {
  return asBoolean(asObject(metadata).simulated);
}

function relatedId(
  metadata: Record<string, unknown>,
  key: "initiativeId" | "collaborationId",
  entityType: string | null,
  entityId: string | null,
  expectedEntityType: "initiative" | "collaboration",
): string | null {
  const fromMetadata = asString(metadata[key]);
  if (fromMetadata) {
    return fromMetadata;
  }

  if (entityType === expectedEntityType) {
    return entityId;
  }

  return null;
}

export function toInteractionEvent(row: InteractionActivityRow): InteractionEvent {
  const metadata = asObject(row.metadata);
  const targetType = asActorType(metadata.targetActorType);
  const targetId = asString(metadata.targetActorId);

  return {
    id: row.id,
    occurredAt: row.createdAt,
    eventType: row.activityType,
    sourceActor: actorRef(row.actorType, row.actorId),
    targetActor: actorRef(targetType, targetId),
    initiativeId: relatedId(
      metadata,
      "initiativeId",
      row.entityType,
      row.entityId,
      "initiative",
    ),
    collaborationId: relatedId(
      metadata,
      "collaborationId",
      row.entityType,
      row.entityId,
      "collaboration",
    ),
    description: row.summary,
    isSeededDemoHistory: isSeededDemoMetadata(metadata),
    isSimulated: isSimulatedMetadata(metadata),
  };
}

export function activityRecordToInteraction(row: ActivityRecord): InteractionEvent {
  return toInteractionEvent(row);
}
