import { describe, expect, it } from "vitest";
import {
  COMMUNICATIONS_TOOLS,
  COORDINATOR_TOOLS,
  EVENT_PLANNER_TOOLS,
} from "@/agents/organizational/catalog";
import {
  createOrganizationalToolRegistry,
  ORGANIZATIONAL_TOOLS,
} from "../organizational";

describe("organizational tool registry", () => {
  it("registers a stable set of read-only organizational tools", () => {
    const registry = createOrganizationalToolRegistry();
    const names = registry.list().map((tool) => tool.name).sort();

    expect(ORGANIZATIONAL_TOOLS.map((tool) => tool.name).sort()).toEqual(names);
    expect(names).toContain("get_organization_overview");
    expect(names).toContain("get_member_profile");
    expect(names).toContain("find_members_available");
    expect(names.some((name) => /send|assign|create|delete|update/i.test(name))).toBe(
      false,
    );
  });

  it("covers every tool referenced by the three agents", () => {
    const registry = createOrganizationalToolRegistry();
    const allowed = new Set([
      ...COORDINATOR_TOOLS,
      ...EVENT_PLANNER_TOOLS,
      ...COMMUNICATIONS_TOOLS,
    ]);

    for (const name of allowed) {
      expect(registry.has(name)).toBe(true);
    }
  });

  it("validates tool names for the model loop", () => {
    for (const tool of ORGANIZATIONAL_TOOLS) {
      expect(tool.name).toMatch(/^[a-z][a-z0-9_]*$/);
      expect(tool.description.length).toBeGreaterThan(20);
    }
  });
});
