import type { ParticipantType } from "./organization";

/**
 * Ticket 10 interaction-history contract.
 *
 * Ticket 11 visualizes this shape. It does not define a second backend model.
 * The UI loader consumes `listInteractionHistory`. A frontend adapter can also
 * map existing organizational records onto this contract without inventing events.
 */

export const INTERACTION_PAIR_KINDS = [
  "human-human",
  "human-agent",
  "agent-agent",
] as const;

export type InteractionPairKind = (typeof INTERACTION_PAIR_KINDS)[number];

export const INTERACTION_ORIGINS = ["seeded", "live"] as const;

export type InteractionOrigin = (typeof INTERACTION_ORIGINS)[number];

export interface InteractionParticipant {
  actorId: string;
  actorType: ParticipantType;
  displayName: string;
  personId: string | null;
  agentId: string | null;
}

export interface InteractionObjective {
  id: string;
  title: string;
  kind: "collaboration" | "initiative" | "goal";
}

export interface InteractionEvent {
  id: string;
  summary: string;
  occurredAt: string;
  pairKind: InteractionPairKind | null;
  origin: InteractionOrigin;
  participants: InteractionParticipant[];
  relatedObjective: InteractionObjective | null;
}

export interface InteractionConnection {
  id: string;
  sourceActorId: string;
  targetActorId: string;
  pairKind: InteractionPairKind;
  eventCount: number;
  lastOccurredAt: string;
  lastEventId: string;
}

export interface InteractionHistory {
  events: InteractionEvent[];
  connections: InteractionConnection[];
}

export interface InteractionHistoryQuery {
  limit?: number;
}
