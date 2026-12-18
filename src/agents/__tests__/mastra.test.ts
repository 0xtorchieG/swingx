import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { RequestContext } from "@mastra/core/request-context";
import { createTool } from "@/lib/tools/registry";
import { createOrganizationalToolRegistry } from "@/lib/tools/organizational";
import {
  COMMUNICATIONS_TOOLS,
  COORDINATOR_TOOLS,
  EVENT_PLANNER_TOOLS,
} from "../organizational/catalog";
import {
  communicationsAgent,
  eventPlannerAgent,
  organizationCoordinatorAgent,
} from "../organizational/definitions";
import { createOrganizationalRuntime } from "../organizational/runtime";
import { MemoryExecutionPersistence } from "../persistence/memory";
import { ScriptedProvider, textResponse } from "../test-support/scripted-provider";
import { mastra } from "@/mastra";
import { toMastraTool } from "@/mastra/tools";
import { COLLABORATION_WORKFLOW_STEP_IDS } from "@/mastra/workflows/introductory-rowing-day";
import { INTRODUCTORY_ROWING_DAY_WORKFLOW_ID } from "../collaboration/workflow";

const rootDir = join(dirname(fileURLToPath(import.meta.url)), "../../..");

describe("Mastra organizational agents", () => {
  it("exports a Mastra instance for the platform CLI", () => {
    expect(mastra.getAgentById("organization-coordinator").id).toBe(
      "organization-coordinator",
    );
    expect(mastra.getWorkflow(INTRODUCTORY_ROWING_DAY_WORKFLOW_ID).id).toBe(
      INTRODUCTORY_ROWING_DAY_WORKFLOW_ID,
    );
  });

  it("registers all three agents on the Mastra instance", () => {
    const runtime = createOrganizationalRuntime({
      persistence: new MemoryExecutionPersistence(),
      provider: new ScriptedProvider([]),
      silent: true,
    });

    expect(runtime.mastra.getAgentById("organization-coordinator").id).toBe(
      "organization-coordinator",
    );
    expect(runtime.mastra.getAgentById("event-planner").id).toBe("event-planner");
    expect(runtime.mastra.getAgentById("communications-agent").id).toBe(
      "communications-agent",
    );
  });

  it("keeps per-agent tool allowlists on the Mastra agents", async () => {
    const runtime = createOrganizationalRuntime({
      persistence: new MemoryExecutionPersistence(),
      provider: new ScriptedProvider([]),
      silent: true,
    });

    const coordinatorTools = Object.keys(
      await runtime.mastra.getAgentById("organization-coordinator").listTools(),
    );
    const plannerTools = Object.keys(
      await runtime.mastra.getAgentById("event-planner").listTools(),
    );
    const commsTools = Object.keys(
      await runtime.mastra.getAgentById("communications-agent").listTools(),
    );

    expect(coordinatorTools.sort()).toEqual([...COORDINATOR_TOOLS].sort());
    expect(plannerTools.sort()).toEqual([...EVENT_PLANNER_TOOLS].sort());
    expect(commsTools.sort()).toEqual([...COMMUNICATIONS_TOOLS].sort());
    expect(commsTools).not.toContain("find_members_available");
    expect(commsTools).not.toContain("list_open_tasks");
  });

  it("preserves each agent's instructions", async () => {
    const runtime = createOrganizationalRuntime({
      persistence: new MemoryExecutionPersistence(),
      provider: new ScriptedProvider([]),
      silent: true,
    });

    const coordinator = String(
      await runtime.mastra.getAgentById("organization-coordinator").getInstructions(),
    );
    const planner = String(
      await runtime.mastra.getAgentById("event-planner").getInstructions(),
    );
    const comms = String(
      await runtime.mastra.getAgentById("communications-agent").getInstructions(),
    );

    expect(coordinator).toContain("You are the Organization Coordinator for SwingX Rowing Club.");
    expect(planner).toContain("You are the Event Planner for SwingX Rowing Club.");
    expect(comms).toContain("You are the Communications Agent for SwingX Rowing Club.");
    expect(coordinator).toContain(organizationCoordinatorAgent.instructions);
    expect(planner).toContain(eventPlannerAgent.instructions);
    expect(comms).toContain(communicationsAgent.instructions);
  });

  it("executes each agent through Mastra", async () => {
    const runtime = createOrganizationalRuntime({
      persistence: new MemoryExecutionPersistence(),
      provider: new ScriptedProvider([
        textResponse("Coordinator via Mastra."),
        textResponse("Planner via Mastra."),
        textResponse("Communications via Mastra."),
      ]),
      silent: true,
    });

    const coordinator = await runtime.executeAgent({
      agentId: "organization-coordinator",
      input: "Reply without tools.",
    });
    const planner = await runtime.executeAgent({
      agentId: "event-planner",
      input: "Reply without tools.",
    });
    const comms = await runtime.executeAgent({
      agentId: "communications-agent",
      input: "Reply without tools.",
    });

    expect(coordinator.status).toBe("completed");
    expect(planner.status).toBe("completed");
    expect(comms.status).toBe("completed");
    expect(coordinator.response).toContain("Coordinator via Mastra");
    expect(planner.response).toContain("Planner via Mastra");
    expect(comms.response).toContain("Communications via Mastra");
    expect(coordinator.provider).toBe("scripted");
  });
});

describe("Mastra tool adapters", () => {
  it("delegates to SwingX tools instead of querying Supabase", async () => {
    let called = false;
    const swingxTool = createTool({
      name: "probe_service",
      description: "Fixture used to prove Mastra tools call SwingX services.",
      inputSchema: z.object({}).strict(),
      execute: () => {
        called = true;
        return { source: "swingx-service" };
      },
    });

    const mastraTool = toMastraTool(swingxTool);
    const requestContext = new RequestContext();
    requestContext.set("executionId", "exec-1");
    requestContext.set("agentId", "organization-coordinator");

    const output = await mastraTool.execute!({}, { requestContext });

    expect(called).toBe(true);
    expect(output).toEqual({ source: "swingx-service" });
  });

  it("does not import Supabase in organizational tools", () => {
    const source = readFileSync(
      join(rootDir, "src/lib/tools/organizational.ts"),
      "utf8",
    );
    expect(source).not.toMatch(/from ["']@\/lib\/supabase/);
    expect(source).not.toMatch(/from ["']@supabase\//);
    expect(source).toMatch(/from ["']@\/services/);
    expect(createOrganizationalToolRegistry().list().length).toBeGreaterThan(0);
  });
});

describe("Mastra collaboration workflow", () => {
  it("defines the four sequential rowing-day steps", () => {
    expect(COLLABORATION_WORKFLOW_STEP_IDS).toEqual([
      "coordinator-brief",
      "event-plan",
      "communications-draft",
      "coordinator-synthesis",
    ]);

    const runtime = createOrganizationalRuntime({
      persistence: new MemoryExecutionPersistence(),
      provider: new ScriptedProvider([]),
      silent: true,
    });
    const workflow = runtime.mastra.getWorkflow(INTRODUCTORY_ROWING_DAY_WORKFLOW_ID);
    expect(workflow.id).toBe(INTRODUCTORY_ROWING_DAY_WORKFLOW_ID);
  });
});

describe("client-side secrets", () => {
  it("does not expose xAI or Mastra credentials to the browser", () => {
    const envExample = readFileSync(join(rootDir, ".env.example"), "utf8");
    expect(envExample).toMatch(/^XAI_API_KEY=/m);
    expect(envExample).not.toMatch(/NEXT_PUBLIC_XAI/);
    expect(envExample).not.toMatch(/NEXT_PUBLIC_MASTRA/);

    const clientFiles = [
      "src/components/agents/AgentInvoke.tsx",
      "src/components/collaboration/CollaborationWorkspace.tsx",
      "src/app/agents/page.tsx",
      "src/app/collaborate/page.tsx",
    ];

    for (const relative of clientFiles) {
      const source = readFileSync(join(rootDir, relative), "utf8");
      expect(source).not.toMatch(/XAI_API_KEY/);
      expect(source).not.toMatch(/@mastra\/core/);
    }
  });
});
