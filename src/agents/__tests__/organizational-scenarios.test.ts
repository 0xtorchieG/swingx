import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { listRecentAgentRuns } from "@/services/agent-runs";
import { toInvocationView } from "../organizational/public";
import { createOrganizationalRuntime } from "../organizational/runtime";
import { createDatabaseExecutionPersistence } from "../persistence/database";
import { MemoryExecutionPersistence } from "../persistence/memory";
import { mapExecutionToAgentRunInsert } from "../persistence/agent-runs";
import {
  ScriptedProvider,
  textResponse,
  toolResponse,
} from "../test-support/scripted-provider";

function loadEnvLocal(): void {
  const envPath = path.resolve(process.cwd(), ".env.local");

  if (!existsSync(envPath)) {
    return;
  }

  for (const line of readFileSync(envPath, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) {
      continue;
    }

    const separator = trimmed.indexOf("=");
    const key = trimmed.slice(0, separator);
    let value = trimmed.slice(separator + 1);
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

loadEnvLocal();

const hasDatabase = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY,
);
const hasXai =
  process.env.RUN_XAI_SMOKE === "1" && Boolean(process.env.XAI_API_KEY);

const ORG = "a0000000-0000-4000-8000-000000000001";
const COORDINATOR_DB = "e0000000-0000-4000-8000-000000000001";
const PLANNER_DB = "e0000000-0000-4000-8000-000000000002";
const COMMS_DB = "e0000000-0000-4000-8000-000000000003";

describe("organizational demonstration scenarios (scripted)", () => {
  it("maps a completed coordinator execution onto agent_runs", () => {
    const row = mapExecutionToAgentRunInsert({
      id: "11111111-1111-4111-8111-111111111111",
      agentId: "organization-coordinator",
      status: "completed",
      startedAt: "2026-01-01T00:00:00.000Z",
      completedAt: "2026-01-01T00:00:02.000Z",
      input: "Give me an overview of SwingX Rowing Club.",
      organizationId: ORG,
      databaseAgentId: COORDINATOR_DB,
      result: {
        executionId: "11111111-1111-4111-8111-111111111111",
        agentId: "organization-coordinator",
        status: "completed",
        startedAt: "2026-01-01T00:00:00.000Z",
        completedAt: "2026-01-01T00:00:02.000Z",
        response: "Verified facts: the club exists.",
        output: "Verified facts: the club exists.",
        toolCalls: [
          {
            id: "call_1",
            name: "get_organization_overview",
            arguments: {},
            result: { organization: { name: "SwingX Rowing Club" } },
            status: "succeeded",
            startedAt: "2026-01-01T00:00:00.100Z",
            completedAt: "2026-01-01T00:00:00.200Z",
            durationMs: 100,
          },
        ],
        error: null,
        provider: "scripted",
        model: "grok-4.7",
        usage: { promptTokens: 10, completionTokens: 5, totalTokens: 15 },
        iterations: 2,
      },
      error: null,
    });

    expect(row.agent_id).toBe(COORDINATOR_DB);
    expect(row.organization_id).toBe(ORG);
    expect(row.status).toBe("succeeded");
    expect(row.tool_name).toBe("get_organization_overview");
    expect(row.attempt.agent_definition_id).toBe("organization-coordinator");
    expect(row.error_message).toBeNull();
  });

  it("records failed executions with a structured error", () => {
    const row = mapExecutionToAgentRunInsert({
      id: "22222222-2222-4222-8222-222222222222",
      agentId: "event-planner",
      status: "failed",
      startedAt: "2026-01-01T00:00:00.000Z",
      completedAt: "2026-01-01T00:00:01.000Z",
      input: "Plan the rowing day.",
      organizationId: ORG,
      databaseAgentId: PLANNER_DB,
      result: {
        executionId: "22222222-2222-4222-8222-222222222222",
        agentId: "event-planner",
        status: "failed",
        startedAt: "2026-01-01T00:00:00.000Z",
        completedAt: "2026-01-01T00:00:01.000Z",
        response: null,
        output: null,
        toolCalls: [],
        error: { code: "unknown_tool", message: "Not authorized." },
        provider: "scripted",
        model: "grok-4.7",
        usage: null,
        iterations: 1,
      },
      error: { code: "unknown_tool", message: "Not authorized." },
    });

    expect(row.status).toBe("failed");
    expect(row.error_message).toBe("Not authorized.");
    expect(row.outcome).toMatchObject({ status: "failed" });
  });

  it("exposes a public invocation view without provider internals", () => {
    const view = toInvocationView({
      executionId: "33333333-3333-4333-8333-333333333333",
      agentId: "communications-agent",
      status: "completed",
      startedAt: "2026-01-01T00:00:00.000Z",
      completedAt: "2026-01-01T00:00:01.000Z",
      response: "Draft invitation.",
      output: "Draft invitation.",
      toolCalls: [
        {
          id: "call_1",
          name: "list_groups",
          arguments: {},
          result: [{ slug: "events-community" }],
          status: "succeeded",
          startedAt: "2026-01-01T00:00:00.100Z",
          completedAt: "2026-01-01T00:00:00.200Z",
          durationMs: 100,
        },
      ],
      error: null,
      provider: "xai",
      model: "grok-4.7",
      usage: { promptTokens: 8, completionTokens: 4, totalTokens: 12 },
      iterations: 2,
    });

    expect(view.response).toBe("Draft invitation.");
    expect(view.toolCalls).toEqual([
      {
        id: "call_1",
        name: "list_groups",
        status: "succeeded",
        durationMs: 100,
        error: undefined,
      },
    ]);
    expect(view).not.toHaveProperty("usage");
    expect(JSON.stringify(view)).not.toMatch(/api_key|service_role/i);
  });
});

describe.skipIf(!hasDatabase)("organizational tools against the demo organization", () => {
  it("lets the coordinator read a real overview through a scripted tool call", async () => {
    const persistence = new MemoryExecutionPersistence();
    const runtime = createOrganizationalRuntime({
      persistence,
      provider: new ScriptedProvider([
        toolResponse([{ id: "call_overview", name: "get_organization_overview", arguments: {} }]),
        textResponse(
          "Verified facts: SwingX Rowing Club exists in the organizational record.\nAnalysis: this is a scripted check.\nRecommendations: none.\nMissing information: none.",
        ),
      ]),
      silent: true,
    });

    const result = await runtime.executeAgent({
      agentId: "organization-coordinator",
      input:
        "Give me an overview of SwingX Rowing Club. What capabilities do we have, who are our key connectors, and where could we improve coordination?",
      context: { organizationId: ORG, databaseAgentId: COORDINATOR_DB },
    });

    expect(result.status).toBe("completed");
    expect(result.toolCalls[0]?.status).toBe("succeeded");
    const overview = result.toolCalls[0]?.result as { organization?: { name?: string } };
    expect(overview.organization?.name).toBe("SwingX Rowing Club");
  }, 30_000);

  it("lets the event planner query availability without assigning people", async () => {
    const runtime = createOrganizationalRuntime({
      persistence: new MemoryExecutionPersistence(),
      provider: new ScriptedProvider([
        toolResponse([
          {
            id: "call_req",
            name: "find_members_for_event_requirement",
            arguments: {
              weekday: "saturday",
              startTime: "09:00",
              endTime: "11:00",
              skillSlug: "event-organization",
            },
          },
        ]),
        textResponse(
          "Recommendations: propose helpers from the tool result. Do not claim anyone accepted.",
        ),
      ]),
      silent: true,
    });

    const result = await runtime.executeAgent({
      agentId: "event-planner",
      input:
        "Help us organize an introductory rowing day for 20 prospective members. Who should help, what responsibilities do we need, and what should we do next?",
      context: { organizationId: ORG, databaseAgentId: PLANNER_DB },
    });

    expect(result.status).toBe("completed");
    expect(result.toolCalls[0]?.name).toBe("find_members_for_event_requirement");
    expect(result.toolCalls[0]?.status).toBe("succeeded");
    expect(result.response?.toLowerCase()).not.toMatch(/has accepted|already assigned/);
  }, 30_000);

  it("lets the communications agent list groups while drafting", async () => {
    const runtime = createOrganizationalRuntime({
      persistence: new MemoryExecutionPersistence(),
      provider: new ScriptedProvider([
        toolResponse([{ id: "call_groups", name: "list_groups", arguments: {} }]),
        textResponse(
          "Here is a draft invitation. It has not been sent. Audience selection follows the groups returned by the tool.",
        ),
      ]),
      silent: true,
    });

    const result = await runtime.executeAgent({
      agentId: "communications-agent",
      input:
        "Draft an invitation for our introductory rowing day for prospective members. Suggest who should receive it and explain the audience selection.",
      context: { organizationId: ORG, databaseAgentId: COMMS_DB },
    });

    expect(result.status).toBe("completed");
    expect(result.toolCalls[0]?.status).toBe("succeeded");
    expect(result.response?.toLowerCase()).toContain("not been sent");
  }, 30_000);

  it("persists a completed run to agent_runs", async () => {
    const persistence = createDatabaseExecutionPersistence();
    const runtime = createOrganizationalRuntime({
      persistence,
      provider: new ScriptedProvider([
        textResponse("Persisted without tool calls."),
      ]),
      silent: true,
    });

    const result = await runtime.executeAgent({
      agentId: "organization-coordinator",
      input: "Persistence check.",
      context: { organizationId: ORG, databaseAgentId: COORDINATOR_DB },
    });

    expect(result.status).toBe("completed");
    const stored = await persistence.get(result.executionId);
    expect(stored?.status).toBe("completed");
    const recent = await listRecentAgentRuns(COORDINATOR_DB, 5);
    expect(recent.some((run) => run.id === result.executionId)).toBe(true);
  }, 30_000);
});

describe.skipIf(!hasDatabase || !hasXai)("live demonstration scenarios", () => {
  it("runs the coordinator prompt against the real provider", async () => {
    const runtime = createOrganizationalRuntime({ silent: true });
    const result = await runtime.executeAgent({
      agentId: "organization-coordinator",
      input:
        "Give me an overview of SwingX Rowing Club. What capabilities do we have, who are our key connectors, and where could we improve coordination?",
      context: { organizationId: ORG, databaseAgentId: COORDINATOR_DB },
    });

    expect(result.status).toBe("completed");
    expect(result.response).toBeTruthy();
    expect(result.toolCalls.length).toBeGreaterThan(0);
  }, 180_000);

  it("runs the event planner prompt against the real provider", async () => {
    const runtime = createOrganizationalRuntime({ silent: true });
    const result = await runtime.executeAgent({
      agentId: "event-planner",
      input:
        "Help us organize an introductory rowing day for 20 prospective members. Who should help, what responsibilities do we need, and what should we do next?",
      context: { organizationId: ORG, databaseAgentId: PLANNER_DB },
    });

    expect(result.status).toBe("completed");
    expect(result.response).toBeTruthy();
    expect(result.response?.toLowerCase()).toMatch(/propos/);
    expect(result.response?.toLowerCase()).not.toMatch(
      /\b(i have assigned|has accepted the (role|responsibility)|accepted the assignment)\b/,
    );
  }, 240_000);

  it("runs the communications prompt against the real provider", async () => {
    const runtime = createOrganizationalRuntime({ silent: true });
    const result = await runtime.executeAgent({
      agentId: "communications-agent",
      input:
        "Draft an invitation for our introductory rowing day for prospective members. Suggest who should receive it and explain the audience selection.",
      context: { organizationId: ORG, databaseAgentId: COMMS_DB },
    });

    expect(result.status).toBe("completed");
    expect(result.response).toBeTruthy();
    expect(result.response?.toLowerCase()).not.toMatch(/i have sent|email was sent|whatsapp/);
  }, 180_000);

  it("completes the four-step rowing-day collaboration through Mastra", async () => {
    const { createOrganizationalCollaborationOrchestrator } = await import(
      "../collaboration/runtime"
    );
    const {
      DEFAULT_ROWING_DAY_OBJECTIVE,
      INTRODUCTORY_ROWING_DAY_WORKFLOW_ID,
    } = await import("../collaboration/workflow");

    const orchestrator = await createOrganizationalCollaborationOrchestrator();
    const started = await orchestrator.start({
      workflowId: INTRODUCTORY_ROWING_DAY_WORKFLOW_ID,
      objective: DEFAULT_ROWING_DAY_OBJECTIVE,
    });

    const startedAt = Date.now();
    let record = await orchestrator.runUntilBlocked(started.id);
    if (record.status === "failed") {
      record = await orchestrator.retryFailedStep(started.id);
      if (record.status === "failed" || record.status === "running" || record.status === "pending") {
        record = await orchestrator.runUntilBlocked(started.id);
      }
    }

    expect(record.status).toBe("completed");
    expect(record.steps.every((step) => step.status === "completed")).toBe(true);
    expect(record.artifacts.map((artifact) => artifact.artifactType)).toEqual([
      "organizational_brief",
      "event_plan",
      "responsibility_proposals",
      "communications_draft",
      "consolidated_plan",
    ]);
    expect(record.workItems.every((item) => item.status === "proposed")).toBe(true);
    expect(record.finalResult?.artifactType).toBe("consolidated_plan");
    console.info(
      JSON.stringify({
        liveCollaborationDurationMs: Date.now() - startedAt,
        stepModels: record.steps.map((step) => ({
          stepKey: step.stepKey,
          status: step.status,
          attemptCount: step.attemptCount,
        })),
      }),
    );
  }, 900_000);
});
