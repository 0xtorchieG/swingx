import { describe, expect, it } from "vitest";
import { createCollaborationOrchestrator } from "../collaboration/orchestrator";
import { MemoryCollaborationRepository } from "../collaboration/repository";
import {
  DEFAULT_ROWING_DAY_OBJECTIVE,
  INTRODUCTORY_ROWING_DAY_WORKFLOW_ID,
} from "../collaboration/workflow";
import { extractJsonObject } from "../collaboration/parse";
import { toCollaborationWorkspaceView } from "../collaboration/public";
import { createOrganizationalRuntime } from "../organizational/runtime";
import { MemoryExecutionPersistence } from "../persistence/memory";
import {
  ScriptedProvider,
  textResponse,
} from "../test-support/scripted-provider";
import { AgentRuntimeError } from "../errors";

const ORG = "a0000000-0000-4000-8000-000000000001";
const COORDINATOR_DB = "e0000000-0000-4000-8000-000000000001";
const PLANNER_DB = "e0000000-0000-4000-8000-000000000002";
const COMMS_DB = "e0000000-0000-4000-8000-000000000003";

const directory = {
  organizationId: ORG,
  agents: {
    "organization-coordinator": COORDINATOR_DB,
    "event-planner": PLANNER_DB,
    "communications-agent": COMMS_DB,
  },
};

function briefJson() {
  return {
    artifactType: "organizational_brief",
    objective: DEFAULT_ROWING_DAY_OBJECTIVE,
    organizationalContext: {
      goal: "Organize an introductory rowing day",
      initiative: "Introductory Rowing Day",
      relevantGroups: ["Events & Community"],
      relevantRoles: ["Event Organizer"],
      relevantPeople: [{ name: "Sophie", why: "Event Organizer role" }],
      connections: ["Sophie collaborates with Claire on intro courses"],
    },
    coordinationRisks: ["Date and venue are not confirmed"],
    missingInformation: ["Exact date", "Venue", "Fee"],
    facts: ["The club has a planned Introductory Rowing Day initiative"],
    recommendations: ["Ask the Event Planner to outline responsibilities"],
    assumptions: ["Prospective members are not yet in the member directory"],
    briefForEventPlanner:
      "Plan a beginner-friendly introductory rowing day for 20 prospective members using Events & Community and the Event Organizer.",
  };
}

function planJson() {
  return {
    artifactType: "event_plan",
    outline: {
      title: "Introductory Rowing Day",
      purpose: "Welcome 20 prospective members to the club",
      format: "On-land briefing plus supervised water session",
      capacity: "20 prospective members",
      suggestedTiming: "A weekend window, date unconfirmed",
      suggestedVenueApproach: "Use the club's usual waterfront if confirmed",
      safetyConsiderations: ["First-aid cover", "Beginner boats"],
    },
    responsibilities: [
      {
        role: "Event lead",
        description: "Coordinate the day",
        suggestedPerson: "Sophie",
        rationale: "Event Organizer in Events & Community",
        availabilityNote: "Weekly windows are not confirmed attendance",
      },
    ],
    missingEventInformation: ["Confirmed date", "Venue", "Safety lead confirmation"],
    facts: ["Sophie holds the Event Organizer role"],
    proposals: ["Sophie as event lead, subject to acceptance"],
    assumptions: ["The club waterfront can host the session"],
    proposedWorkItems: [
      {
        title: "Confirm event date and venue",
        description: "Choose a date and venue before any public invitation.",
        suggestedPerson: "Sophie",
        suggestedAgent: "event-planner",
        rationale: "The brief recorded both as missing.",
        dependencies: [],
        status: "proposed",
      },
      {
        title: "Prepare public invitation",
        description: "Review the communications draft once the date is known.",
        suggestedPerson: null,
        suggestedAgent: "communications-agent",
        rationale: "Invitation cannot go out with invented details.",
        dependencies: ["Confirm event date and venue"],
        status: "proposed",
      },
    ],
  };
}

function commsJson() {
  return {
    artifactType: "communications_draft",
    isDraft: true,
    internalReviewers: [
      { name: "Sophie", why: "Proposed event lead from the event plan" },
    ],
    publicAudience: {
      description: "Prospective members mentioned in the club goal, not a stored mailing list",
      supportedByOrganizationalInformation: false,
    },
    audienceRationale:
      "The goal describes 20 prospective members. The directory does not list them as people rows.",
    invitationDraft:
      "DRAFT — not sent. Join SwingX Rowing Club for an introductory rowing day. Date, venue, fee and booking details will follow once confirmed.",
    missingInformation: ["Date", "Venue", "Fee", "RSVP process", "Contact details"],
    inventedDetailsAvoided: ["date", "venue", "fee", "booking link"],
    facts: ["The Communications Agent drafts only"],
    proposals: ["Internal review by the proposed event lead"],
    assumptions: ["A later human will approve any send"],
  };
}

function consolidatedJson() {
  return {
    artifactType: "consolidated_plan",
    objectiveAndContext:
      "Organize an introductory rowing day for 20 prospective members, using the planned club initiative.",
    eventProposal:
      "Beginner briefing plus supervised water session, capacity 20, date and venue still open.",
    suggestedResponsibilities: [
      {
        role: "Event lead",
        description: "Coordinate the day",
        suggestedPerson: "Sophie",
        rationale: "Event Organizer; proposal only",
        availabilityNote: "Availability windows are not attendance",
      },
    ],
    communicationsDraft:
      "DRAFT invitation for prospective members, with date, venue and fee left blank.",
    outstandingDecisions: ["Date", "Venue", "Who accepts event lead"],
    missingInformation: ["Date", "Venue", "Fee", "RSVP process"],
    recommendedNextSteps: [
      "Confirm date and venue",
      "Review the draft invitation",
      "Do not send or assign yet",
    ],
    facts: ["Initiative exists", "Sophie is Event Organizer"],
    proposals: ["Sophie as event lead", "Draft invitation for later review"],
    assumptions: ["Prospective members are not stored as people"],
    specialistContributionsPreserved: {
      coordinator:
        "Organizational brief: Events & Community, Event Organizer, missing date and venue.",
      eventPlanner:
        "Event outline for 20 beginners and proposed work items, no assignments.",
      communications:
        "Draft invitation that refuses to invent date, venue, fee or booking links.",
    },
    proposedWorkItems: [
      {
        title: "Confirm event date and venue",
        description: "Choose a date and venue before any public invitation.",
        suggestedPerson: "Sophie",
        suggestedAgent: "event-planner",
        rationale: "Both specialists flagged this as missing.",
        dependencies: [],
        status: "proposed",
      },
      {
        title: "Review beginner session format",
        description: "Confirm the briefing-plus-water format with coaching.",
        suggestedPerson: null,
        suggestedAgent: "event-planner",
        rationale: "The outline is still a proposal.",
        dependencies: [],
        status: "proposed",
      },
      {
        title: "Confirm safety arrangements",
        description: "Confirm first-aid cover before the day.",
        suggestedPerson: null,
        suggestedAgent: null,
        rationale: "Safety was listed as a consideration, not a confirmed plan.",
        dependencies: ["Confirm event date and venue"],
        status: "proposed",
      },
      {
        title: "Prepare public invitation",
        description: "Human review of the draft before any send.",
        suggestedPerson: null,
        suggestedAgent: "communications-agent",
        rationale: "The message is a draft.",
        dependencies: ["Confirm event date and venue"],
        status: "proposed",
      },
    ],
  };
}

function userMessage(request: { messages: Array<{ role: string; content?: string | null }> }) {
  const message = [...request.messages].reverse().find((item) => item.role === "user");
  return message?.content ?? "";
}

describe("collaboration JSON parsing", () => {
  it("extracts a fenced JSON object", () => {
    const parsed = extractJsonObject("```json\n{\"artifactType\":\"organizational_brief\"}\n```");
    expect(parsed).toEqual({ artifactType: "organizational_brief" });
  });
});

describe("introductory rowing day collaboration", () => {
  it("runs coordinator, event planner, communications, then coordinator synthesis", async () => {
    const provider = new ScriptedProvider([
      textResponse(JSON.stringify(briefJson())),
      textResponse(JSON.stringify(planJson())),
      textResponse(JSON.stringify(commsJson())),
      textResponse(JSON.stringify(consolidatedJson())),
    ]);
    const repository = new MemoryCollaborationRepository();
    const orchestrator = createCollaborationOrchestrator({
      runtime: createOrganizationalRuntime({
        persistence: new MemoryExecutionPersistence(),
        provider,
        silent: true,
      }),
      repository,
      directory,
    });

    const started = await orchestrator.start({
      workflowId: INTRODUCTORY_ROWING_DAY_WORKFLOW_ID,
      objective: DEFAULT_ROWING_DAY_OBJECTIVE,
      initiative: {
        id: "a0000000-0000-4000-8000-000000000003",
        title: "Introductory Rowing Day",
        status: "planned",
      },
    });

    expect(started.status).toBe("pending");
    expect(started.steps).toHaveLength(4);
    expect(started.steps[0].agentDefinitionId).toBe("organization-coordinator");
    expect(started.steps[1].agentDefinitionId).toBe("event-planner");
    expect(started.steps[2].agentDefinitionId).toBe("communications-agent");
    expect(started.steps[3].agentDefinitionId).toBe("organization-coordinator");

    const completed = await orchestrator.runUntilBlocked(started.id);

    expect(completed.status).toBe("completed");
    expect(completed.steps.every((step) => step.status === "completed")).toBe(true);
    expect(completed.artifacts.map((artifact) => artifact.artifactType)).toEqual([
      "organizational_brief",
      "event_plan",
      "responsibility_proposals",
      "communications_draft",
      "consolidated_plan",
    ]);
    expect(completed.workItems.length).toBeGreaterThan(0);
    expect(completed.workItems.every((item) => item.status === "proposed")).toBe(true);
    expect(completed.finalResult?.artifactType).toBe("consolidated_plan");

    const plannerPrompt = userMessage(provider.requests[1]);
    expect(plannerPrompt).toContain("organizational_brief");
    expect(plannerPrompt).toContain("briefForEventPlanner");

    const commsPrompt = userMessage(provider.requests[2]);
    expect(commsPrompt).toContain("event_plan");
    expect(commsPrompt).toContain("organizational_brief");

    const synthesisPrompt = userMessage(provider.requests[3]);
    expect(synthesisPrompt).toContain("communications_draft");
    expect(synthesisPrompt).toContain("event_plan");

    const view = toCollaborationWorkspaceView(completed);
    expect(view.canRetry).toBe(false);
    expect(view.workItems.every((item) => item.status === "proposed")).toBe(true);
  });

  it("keeps earlier contributions when a later step fails and is retried", async () => {
    const provider = new ScriptedProvider([
      textResponse(JSON.stringify(briefJson())),
      () => {
        throw new AgentRuntimeError("provider_api_error", "Event Planner timed out.");
      },
      textResponse(JSON.stringify(planJson())),
      textResponse(JSON.stringify(commsJson())),
      textResponse(JSON.stringify(consolidatedJson())),
    ]);
    const repository = new MemoryCollaborationRepository();
    const orchestrator = createCollaborationOrchestrator({
      runtime: createOrganizationalRuntime({
        persistence: new MemoryExecutionPersistence(),
        provider,
        silent: true,
      }),
      repository,
      directory,
    });

    const started = await orchestrator.start({
      workflowId: INTRODUCTORY_ROWING_DAY_WORKFLOW_ID,
      objective: DEFAULT_ROWING_DAY_OBJECTIVE,
    });
    const failed = await orchestrator.runUntilBlocked(started.id);

    expect(failed.status).toBe("failed");
    expect(failed.steps[0].status).toBe("completed");
    expect(failed.steps[1].status).toBe("failed");
    expect(failed.steps[1].errorMessage).toContain("timed out");
    expect(failed.artifacts).toHaveLength(1);
    expect(failed.artifacts[0].artifactType).toBe("organizational_brief");
    expect(toCollaborationWorkspaceView(failed).canRetry).toBe(true);

    const retried = await orchestrator.retryFailedStep(started.id);
    expect(retried.steps[1].status).toBe("completed");
    expect(retried.artifacts.some((artifact) => artifact.artifactType === "event_plan")).toBe(
      true,
    );

    const completed = await orchestrator.runUntilBlocked(started.id);
    expect(completed.status).toBe("completed");
    expect(completed.steps[0].attemptCount).toBe(1);
    expect(completed.steps[1].attemptCount).toBe(2);
    expect(completed.artifacts.map((artifact) => artifact.artifactType)).toContain(
      "organizational_brief",
    );
  });

  it("does not treat a collaboration as an individual agent run", async () => {
    const repository = new MemoryCollaborationRepository();
    const orchestrator = createCollaborationOrchestrator({
      runtime: createOrganizationalRuntime({
        persistence: new MemoryExecutionPersistence(),
        provider: new ScriptedProvider([]),
        silent: true,
      }),
      repository,
      directory,
    });

    const started = await orchestrator.start({
      workflowId: INTRODUCTORY_ROWING_DAY_WORKFLOW_ID,
      objective: DEFAULT_ROWING_DAY_OBJECTIVE,
    });

    expect(started.id).not.toBe(started.steps[0].id);
    expect(started.workflowId).toBe(INTRODUCTORY_ROWING_DAY_WORKFLOW_ID);
    expect(started.steps.every((step) => step.agentRunId === null)).toBe(true);
  });
});

describe("standalone organizational invocation", () => {
  it("still completes a single-agent run outside a collaboration", async () => {
    const runtime = createOrganizationalRuntime({
      persistence: new MemoryExecutionPersistence(),
      provider: new ScriptedProvider([
        textResponse("Verified facts: standalone invocation still works."),
      ]),
      silent: true,
    });

    const result = await runtime.executeAgent({
      agentId: "communications-agent",
      input: "Reply without tools.",
      context: { organizationId: ORG, databaseAgentId: COMMS_DB },
    });

    expect(result.status).toBe("completed");
    expect(result.response).toContain("standalone invocation");
  });
});
