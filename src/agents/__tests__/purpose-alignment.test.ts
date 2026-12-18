import { describe, expect, it } from "vitest";
import { createCollaborationOrchestrator } from "../collaboration/orchestrator";
import { MemoryCollaborationRepository } from "../collaboration/repository";
import {
  DEFAULT_ROWING_DAY_OBJECTIVE,
  INTRODUCTORY_ROWING_DAY_WORKFLOW_ID,
} from "../collaboration/workflow";
import { createOrganizationalRuntime } from "../organizational/runtime";
import { MemoryExecutionPersistence } from "../persistence/memory";
import {
  allowAllPurposeEvaluator,
  createModelPurposeEvaluator,
  evaluatePurposeAlignment,
  fixedPurposeEvaluator,
  seededRowingClubPurposeContext,
} from "../purpose";
import {
  ScriptedProvider,
  textResponse,
  toolResponse,
} from "../test-support/scripted-provider";
import { eventPlannerAgent } from "../organizational/definitions";
import { purposeAgentRefFromDefinition } from "../purpose/context";

const ORG = "a0000000-0000-4000-8000-000000000001";
const PLANNER_DB = "e0000000-0000-4000-8000-000000000002";
const COORDINATOR_DB = "e0000000-0000-4000-8000-000000000001";
const COMMS_DB = "e0000000-0000-4000-8000-000000000003";

const directory = {
  organizationId: ORG,
  agents: {
    "organization-coordinator": COORDINATOR_DB,
    "event-planner": PLANNER_DB,
    "communications-agent": COMMS_DB,
  },
};

const planner = purposeAgentRefFromDefinition(eventPlannerAgent);
const seed = seededRowingClubPurposeContext();

function assessmentJson(body: {
  outcome: "aligned" | "adjacent" | "out_of_scope" | "unclear";
  explanation: string;
  supportingGoals?: string[];
  alternative?: string | null;
}) {
  return JSON.stringify({
    outcome: body.outcome,
    explanation: body.explanation,
    supportingGoals: body.supportingGoals ?? [],
    alternative: body.alternative ?? null,
  });
}

describe("purpose evaluator", () => {
  it("classifies the seeded rowing-club examples", async () => {
    const cases = [
      {
        request: "Organize an introductory rowing day",
        outcome: "aligned" as const,
        explanation: "This is the club's current high-priority goal.",
        supportingGoals: ["Organize an introductory rowing day"],
      },
      {
        request: "Find ways to recruit more young rowers",
        outcome: "aligned" as const,
        explanation: "Recruiting young rowers welcomes prospective members onto the water.",
        supportingGoals: ["Organize an introductory rowing day"],
      },
      {
        request: "Organize a joint rowing and swimming open day to attract new members",
        outcome: "adjacent" as const,
        explanation: "A joint open day can introduce people to rowing if we keep rowing at the centre.",
      },
      {
        request: "Organize an independent swimming competition",
        outcome: "out_of_scope" as const,
        explanation: "An independent swimming competition does not support the club's rowing purpose.",
        alternative: "Explore a joint water sports open day to introduce more people to rowing.",
      },
      {
        request: "Organize a sports event",
        outcome: "unclear" as const,
        explanation: "It is not clear which sport this is or how it supports the rowing club.",
      },
    ];

    for (const example of cases) {
      const evaluator = createModelPurposeEvaluator({
        provider: new ScriptedProvider([
          textResponse(
            assessmentJson({
              outcome: example.outcome,
              explanation: example.explanation,
              supportingGoals: example.supportingGoals,
              alternative: example.alternative ?? null,
            }),
          ),
        ]),
      });

      const assessment = await evaluatePurposeAlignment(
        { request: example.request, agent: planner, context: seed },
        evaluator,
      );

      expect(assessment.outcome).toBe(example.outcome);
      expect(assessment.explanation.length).toBeGreaterThan(0);
    }
  });

  it("fails safely to unclear when the model returns invalid JSON", async () => {
    const evaluator = createModelPurposeEvaluator({
      provider: new ScriptedProvider([textResponse("not json")]),
    });
    const assessment = await evaluatePurposeAlignment(
      { request: "Do something", agent: planner, context: seed },
      evaluator,
    );
    expect(assessment.outcome).toBe("unclear");
  });
});

describe("purpose guardrail on individual agents", () => {
  it("does not execute tools for an out-of-scope request", async () => {
    const provider = new ScriptedProvider([
      toolResponse([{ id: "call_1", name: "list_goals", arguments: {} }]),
      textResponse("Should not run."),
    ]);
    const runtime = createOrganizationalRuntime({
      persistence: new MemoryExecutionPersistence(),
      provider,
      silent: true,
      evaluatePurpose: fixedPurposeEvaluator("out_of_scope", {
        explanation:
          "An independent swimming competition doesn't currently support our club's goals.",
        alternative:
          "We could instead explore a joint water sports open day to introduce more people to rowing.",
      }),
    });

    const result = await runtime.executeAgent({
      agentId: "event-planner",
      input: "Organize an independent swimming competition",
      context: { organizationId: ORG, databaseAgentId: PLANNER_DB },
    });

    expect(result.status).toBe("completed");
    expect(result.toolCalls).toEqual([]);
    expect(result.purposeAlignment?.outcome).toBe("out_of_scope");
    expect(result.response?.toLowerCase()).toContain("rowing");
    expect(provider.requests).toHaveLength(0);
  });

  it("allows aligned work and still calls tools", async () => {
    const provider = new ScriptedProvider([
      textResponse("Verified facts: the introductory rowing day is the current goal."),
    ]);
    const runtime = createOrganizationalRuntime({
      persistence: new MemoryExecutionPersistence(),
      provider,
      silent: true,
      evaluatePurpose: fixedPurposeEvaluator("aligned"),
    });

    const result = await runtime.executeAgent({
      agentId: "event-planner",
      input: "Organize an introductory rowing day",
      context: { organizationId: ORG, databaseAgentId: PLANNER_DB },
    });

    expect(result.status).toBe("completed");
    expect(result.purposeAlignment?.outcome).toBe("aligned");
    expect(result.response).toContain("introductory rowing day");
    expect(provider.requests.length).toBeGreaterThan(0);
  });

  it("allows adjacent work with a purpose note", async () => {
    const provider = new ScriptedProvider([
      textResponse("This open day can bring people toward rowing."),
    ]);
    const runtime = createOrganizationalRuntime({
      persistence: new MemoryExecutionPersistence(),
      provider,
      silent: true,
      evaluatePurpose: fixedPurposeEvaluator("adjacent"),
    });

    const result = await runtime.executeAgent({
      agentId: "event-planner",
      input: "Organize a joint rowing and swimming open day to attract new members",
    });

    expect(result.status).toBe("completed");
    expect(result.purposeAlignment?.outcome).toBe("adjacent");
    expect(provider.requests[0]?.messages.some((message) => {
      if (message.role !== "user") {
        return false;
      }
      return message.content.includes("adjacent");
    })).toBe(true);
  });

  it("asks for clarification on unclear requests without tools", async () => {
    const provider = new ScriptedProvider([
      toolResponse([{ id: "call_1", name: "list_goals", arguments: {} }]),
    ]);
    const runtime = createOrganizationalRuntime({
      persistence: new MemoryExecutionPersistence(),
      provider,
      silent: true,
      evaluatePurpose: fixedPurposeEvaluator("unclear"),
    });

    const result = await runtime.executeAgent({
      agentId: "organization-coordinator",
      input: "Organize a sports event",
    });

    expect(result.toolCalls).toEqual([]);
    expect(result.purposeAlignment?.outcome).toBe("unclear");
    expect(provider.requests).toHaveLength(0);
  });
});

describe("purpose guardrail on collaboration", () => {
  it("does not execute the agent for an out-of-scope collaboration step", async () => {
    const provider = new ScriptedProvider([
      textResponse("Should not run."),
    ]);
    const orchestrator = createCollaborationOrchestrator({
      runtime: createOrganizationalRuntime({
        persistence: new MemoryExecutionPersistence(),
        provider,
        silent: true,
        evaluatePurpose: fixedPurposeEvaluator("out_of_scope"),
      }),
      repository: new MemoryCollaborationRepository(),
      directory,
    });

    const started = await orchestrator.start({
      workflowId: INTRODUCTORY_ROWING_DAY_WORKFLOW_ID,
      objective: "Organize an independent swimming competition",
    });
    const failed = await orchestrator.advance(started.id);

    expect(failed.status).toBe("failed");
    expect(failed.steps[0].status).toBe("failed");
    expect(failed.steps[0].toolActivity).toEqual([]);
    expect(failed.artifacts).toHaveLength(0);
    expect(failed.errorMessage?.toLowerCase()).toMatch(/rowing|purpose|swimming/);
    expect(provider.requests).toHaveLength(0);
  });

  it("cannot bypass the guardrail by retrying", async () => {
    const provider = new ScriptedProvider([
      textResponse("Should not run."),
    ]);
    const orchestrator = createCollaborationOrchestrator({
      runtime: createOrganizationalRuntime({
        persistence: new MemoryExecutionPersistence(),
        provider,
        silent: true,
        evaluatePurpose: fixedPurposeEvaluator("out_of_scope"),
      }),
      repository: new MemoryCollaborationRepository(),
      directory,
    });

    const started = await orchestrator.start({
      workflowId: INTRODUCTORY_ROWING_DAY_WORKFLOW_ID,
      objective: "Organize an independent swimming competition",
    });
    await orchestrator.advance(started.id);
    const retried = await orchestrator.retryFailedStep(started.id);

    expect(retried.status).toBe("failed");
    expect(retried.steps[0].status).toBe("failed");
    expect(provider.requests).toHaveLength(0);
  });

  it("still runs an aligned collaboration step", async () => {
    const brief = {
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
      missingInformation: ["Exact date"],
      facts: ["The club has a planned Introductory Rowing Day initiative"],
      recommendations: ["Ask the Event Planner to outline responsibilities"],
      assumptions: ["Prospective members are not yet in the member directory"],
      briefForEventPlanner: "Plan a beginner-friendly introductory rowing day.",
    };
    const provider = new ScriptedProvider([textResponse(JSON.stringify(brief))]);
    const orchestrator = createCollaborationOrchestrator({
      runtime: createOrganizationalRuntime({
        persistence: new MemoryExecutionPersistence(),
        provider,
        silent: true,
        evaluatePurpose: fixedPurposeEvaluator("aligned"),
      }),
      repository: new MemoryCollaborationRepository(),
      directory,
    });

    const started = await orchestrator.start({
      workflowId: INTRODUCTORY_ROWING_DAY_WORKFLOW_ID,
      objective: DEFAULT_ROWING_DAY_OBJECTIVE,
    });
    const advanced = await orchestrator.advance(started.id);

    expect(advanced.steps[0].status).toBe("completed");
    expect(advanced.artifacts[0]?.artifactType).toBe("organizational_brief");
    expect(provider.requests.length).toBeGreaterThan(0);
  });
});

describe("allow-all default for scripted tests", () => {
  it("does not block existing scripted invocations", async () => {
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
    });

    expect(result.status).toBe("completed");
    expect(allowAllPurposeEvaluator).toBeTypeOf("function");
  });
});
