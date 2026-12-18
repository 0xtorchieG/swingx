import { describe, expect, it } from "vitest";
import {
  COMMUNICATIONS_TOOLS,
  COORDINATOR_TOOLS,
  EVENT_PLANNER_TOOLS,
  ORGANIZATIONAL_AGENT_CATALOG,
} from "../organizational/catalog";
import {
  communicationsAgent,
  eventPlannerAgent,
  ORGANIZATIONAL_AGENTS,
  organizationCoordinatorAgent,
} from "../organizational/definitions";
import { createOrganizationalAgentRegistry } from "../organizational/registry";
import { createOrganizationalRuntime } from "../organizational/runtime";
import { MemoryExecutionPersistence } from "../persistence/memory";
import {
  ScriptedProvider,
  textResponse,
  toolResponse,
} from "../test-support/scripted-provider";

describe("organizational agent definitions", () => {
  it("registers three distinct organizational agents", () => {
    const registry = createOrganizationalAgentRegistry();
    const ids = registry.list().map((agent) => agent.id).sort();

    expect(ORGANIZATIONAL_AGENTS).toHaveLength(3);
    expect(ids).toEqual([
      "communications-agent",
      "event-planner",
      "organization-coordinator",
    ]);
    expect(registry.require("organization-coordinator").name).toBe(
      "Organization Coordinator",
    );
    expect(registry.require("event-planner").name).toBe("Event Planner");
    expect(registry.require("communications-agent").name).toBe("Communications Agent");
  });

  it("gives each agent an explicit allowed-tool list", () => {
    expect(organizationCoordinatorAgent.tools).toEqual([...COORDINATOR_TOOLS]);
    expect(eventPlannerAgent.tools).toEqual([...EVENT_PLANNER_TOOLS]);
    expect(communicationsAgent.tools).toEqual([...COMMUNICATIONS_TOOLS]);
    expect(new Set(organizationCoordinatorAgent.tools).size).toBe(
      organizationCoordinatorAgent.tools.length,
    );
    expect(communicationsAgent.tools).not.toContain("find_members_available");
    expect(communicationsAgent.tools).not.toContain("list_open_tasks");
    expect(eventPlannerAgent.tools).toContain("find_members_for_event_requirement");
    expect(eventPlannerAgent.tools).not.toContain("list_recent_activities");
  });

  it("does not grant write or send capabilities", () => {
    const names = ORGANIZATIONAL_AGENT_CATALOG.flatMap((entry) => entry.tools);

    expect(names.every((name) => /^(get|list|find|search|identify)_/.test(name))).toBe(
      true,
    );
    expect(names.some((name) => /send|assign|create|delete|update|email/i.test(name))).toBe(
      false,
    );
  });

  it("keeps catalog tool lists aligned with runtime definitions", () => {
    for (const entry of ORGANIZATIONAL_AGENT_CATALOG) {
      const definition = ORGANIZATIONAL_AGENTS.find((agent) => agent.id === entry.definitionId);
      expect(definition?.tools).toEqual([...entry.tools]);
    }
  });
});

describe("organizational agent permissions", () => {
  it("rejects a tool the communications agent is not allowed to call", async () => {
    const runtime = createOrganizationalRuntime({
      persistence: new MemoryExecutionPersistence(),
      provider: new ScriptedProvider([
        toolResponse([
          {
            id: "call_blocked",
            name: "find_members_available",
            arguments: { weekday: "saturday" },
          },
        ]),
      ]),
      silent: true,
    });

    const result = await runtime.executeAgent({
      agentId: "communications-agent",
      input: "Who is free on Saturday?",
      context: {
        organizationId: "a0000000-0000-4000-8000-000000000001",
        databaseAgentId: "e0000000-0000-4000-8000-000000000003",
      },
    });

    expect(result.status).toBe("failed");
    expect(result.error?.code).toBe("unknown_tool");
  });

  it("completes a no-tool request without touching organizational services", async () => {
    const persistence = new MemoryExecutionPersistence();
    const runtime = createOrganizationalRuntime({
      persistence,
      provider: new ScriptedProvider([
        textResponse("I would need tools to cite members. Treating this as a boundary check."),
      ]),
      silent: true,
    });

    const result = await runtime.executeAgent({
      agentId: "organization-coordinator",
      input: "Reply without tools.",
      context: {
        organizationId: "a0000000-0000-4000-8000-000000000001",
        databaseAgentId: "e0000000-0000-4000-8000-000000000001",
      },
    });

    expect(result.status).toBe("completed");
    expect(result.toolCalls).toEqual([]);
    expect(result.response).toContain("boundary");
  });
});
