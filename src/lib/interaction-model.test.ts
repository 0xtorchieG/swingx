import { describe, expect, it } from "vitest";
import type { InteractionEvent, InteractionParticipant } from "@/types/interaction-history";
import { toInteractionEvent } from "@/services/interaction-history-model";
import {
  connectionIdFor,
  deriveInteractionConnections,
  describeHandoff,
  describeInteraction,
  filterEvents,
  isTechnicalLabel,
  originFromMetadata,
  originHintFromText,
  pairKindFromActors,
  pairKindFromParticipants,
  participantsFromUnknown,
  viewEventFromContract,
} from "./interaction-model";

function participant(
  actorId: string,
  actorType: "human" | "agent",
  name: string,
): InteractionParticipant {
  return {
    actorId,
    actorType,
    displayName: name,
    personId: actorType === "human" ? actorId : null,
    agentId: actorType === "agent" ? actorId : null,
  };
}

function event(
  id: string,
  participants: InteractionParticipant[],
  extras: Partial<InteractionEvent> = {},
): InteractionEvent {
  return {
    id,
    summary: extras.summary ?? "Worked together.",
    occurredAt: extras.occurredAt ?? "2026-12-18T10:00:00.000Z",
    pairKind: extras.pairKind ?? pairKindFromParticipants(participants),
    origin: extras.origin ?? "live",
    participants,
    relatedObjective: extras.relatedObjective ?? null,
  };
}

describe("interaction-model", () => {
  it("classifies pair kinds from participants", () => {
    expect(
      pairKindFromParticipants([
        participant("h1", "human", "Ada"),
        participant("h2", "human", "Ben"),
      ]),
    ).toBe("human-human");
    expect(
      pairKindFromActors(
        { actorType: "human", actorId: "h1" },
        { actorType: "agent", actorId: "a1" },
      ),
    ).toBe("human-agent");
    expect(
      pairKindFromParticipants([
        participant("h1", "human", "Ada"),
        participant("a1", "agent", "Event Planner"),
      ]),
    ).toBe("human-agent");
    expect(
      pairKindFromParticipants([
        participant("a1", "agent", "Event Planner"),
        participant("a2", "agent", "Communications"),
      ]),
    ).toBe("agent-agent");
    expect(pairKindFromParticipants([participant("a1", "agent", "Event Planner")])).toBeNull();
  });

  it("derives connections from events instead of treating them as social ties", () => {
    const planner = participant("a1", "agent", "Event Planner");
    const comms = participant("a2", "agent", "Communications");
    const connections = deriveInteractionConnections([
      event("e1", [planner, comms], { occurredAt: "2026-12-18T12:00:00.000Z" }),
      event("e2", [planner, comms], { occurredAt: "2026-12-18T13:00:00.000Z" }),
      event("e3", [planner]),
    ]);

    expect(connections).toHaveLength(1);
    expect(connections[0]?.id).toBe(connectionIdFor("a1", "a2"));
    expect(connections[0]?.eventCount).toBe(2);
    expect(connections[0]?.lastEventId).toBe("e2");
    expect(connections[0]?.pairKind).toBe("agent-agent");
  });

  it("rewrites technical labels into human-friendly descriptions", () => {
    expect(isTechnicalLabel("collaboration.started")).toBe(true);
    expect(isTechnicalLabel("find_members_available")).toBe(true);
    expect(isTechnicalLabel("Persisted without tool calls.")).toBe(true);
    expect(
      describeInteraction({
        summary: "Started a collaboration: Help us organize an introductory rowing day.",
        activityType: "collaboration.started",
        objectiveTitle: "Help us organize an introductory rowing day.",
      }),
    ).toBe(
      "The club asked the agents to organize an introductory rowing day.",
    );
    expect(
      describeInteraction({
        summary: "event-plan",
        stepKey: "event-plan",
        objectiveTitle: "introductory rowing day",
      }),
    ).toBe("Event Planner identified members available for the rowing day.");
    expect(
      describeInteraction({
        summary: "find_members_available",
        toolName: "find_members_available",
        actorName: "Event Planner",
      }),
    ).toBe("Event Planner looked up who is available.");
    expect(
      describeInteraction({
        summary: "Persisted without tool calls.",
        actorName: "Organization Coordinator",
      }),
    ).toBe("Organization Coordinator contributed to shared work.");
    expect(
      describeInteraction({
        summary: "## Verified facts - SwingX Rowing Club has 50 members",
        actorName: "Communications Agent",
        objectiveTitle: "Help us organize an introductory rowing day",
      }),
    ).toBe("Communications Agent contributed to the rowing-day plan.");
    expect(
      describeHandoff("Organization Coordinator", "Event Planner", "rowing day"),
    ).toBe("Event Planner continued the rowing-day plan from Organization Coordinator.");
  });

  it("reads Ticket 10 metadata when present", () => {
    expect(originFromMetadata({ origin: "seeded" })).toBe("seeded");
    expect(originFromMetadata({ source: "live" })).toBe("live");
    expect(originHintFromText("Demo history: organize a rowing day")).toBe("seeded");
    expect(
      participantsFromUnknown([
        {
          actorId: "a1",
          actorType: "agent",
          displayName: "Event Planner",
          agentId: "a1",
        },
      ]),
    ).toEqual([
      {
        actorId: "a1",
        actorType: "agent",
        displayName: "Event Planner",
        personId: null,
        agentId: "a1",
      },
    ]);
  });

  it("maps Ticket 10 targetActor metadata into a human-agent pair", () => {
    const contract = toInteractionEvent({
      id: "evt-1",
      actorType: "agent",
      actorId: "coord-actor",
      activityType: "agent.consulted_member",
      summary: "Organization Coordinator asked Amelia Hart who could help.",
      entityType: "collaboration",
      entityId: "collab-1",
      metadata: {
        targetActorType: "human",
        targetActorId: "amelia-person",
        seeded: true,
        collaborationId: "collab-1",
      },
      createdAt: "2026-12-01T10:00:00.000Z",
    });

    expect(contract.targetActor).toEqual({
      actorType: "human",
      actorId: "amelia-person",
    });
    expect(contract.isSeededDemoHistory).toBe(true);

    const lookup = new Map<string, InteractionParticipant>([
      [
        "coord-actor",
        participant("coord-actor", "agent", "Organization Coordinator"),
      ],
      [
        "amelia-person",
        {
          actorId: "amelia-actor",
          actorType: "human",
          displayName: "Amelia Hart",
          personId: "amelia-person",
          agentId: null,
        },
      ],
    ]);
    const view = viewEventFromContract(
      contract,
      lookup,
      new Map([
        ["collab-1", { id: "collab-1", title: "Organize a rowing day", kind: "collaboration" }],
      ]),
    );

    expect(view.pairKind).toBe("human-agent");
    expect(view.origin).toBe("seeded");
    expect(view.participants.map((item) => item.displayName)).toEqual([
      "Organization Coordinator",
      "Amelia Hart",
    ]);
    expect(view.participants[1]?.actorId).toBe("amelia-actor");
  });

  it("filters events by pair kind and origin", () => {
    const items = [
      event("s", [participant("h1", "human", "Ada"), participant("a1", "agent", "Planner")], {
        origin: "seeded",
        pairKind: "human-agent",
      }),
      event("l", [participant("a1", "agent", "Planner"), participant("a2", "agent", "Comms")], {
        origin: "live",
        pairKind: "agent-agent",
      }),
    ];

    expect(filterEvents(items, { origin: "seeded" }).map((item) => item.id)).toEqual(["s"]);
    expect(filterEvents(items, { pairKind: "agent-agent" }).map((item) => item.id)).toEqual([
      "l",
    ]);
  });
});
