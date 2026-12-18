import { catalogEntryFor } from "../organizational/catalog";
import type { AgentDefinition } from "../types";
import { getOrganizationContext } from "@/services/context";
import { listGoals, listInitiatives } from "@/services/work";
import { CONFIGURED_MISSION_FALLBACK } from "./config";
import type { PurposeAgentRef, PurposeContext } from "./types";

/**
 * Snapshot of the seeded SwingX Rowing Club purpose, taken from
 * `organizations.purpose`, `goals`, and `initiatives` in seed.sql.
 */
export function seededRowingClubPurposeContext(): PurposeContext {
  return {
    organizationName: "SwingX Rowing Club",
    mission: "Welcome prospective members and run shared on-water activities.",
    missionSource: "organization.purpose",
    goals: [
      {
        title: "Organize an introductory rowing day",
        description:
          "Plan and run an introductory rowing day for 20 prospective members.",
        status: "active",
        priority: "high",
      },
    ],
    initiatives: [
      {
        title: "Introductory Rowing Day",
        description: "Coordinated workstream for the introductory rowing day.",
        status: "planned",
      },
    ],
  };
}

export async function loadPurposeContext(): Promise<PurposeContext> {
  const [organization, goals, initiatives] = await Promise.all([
    getOrganizationContext(),
    listGoals(),
    listInitiatives(),
  ]);

  const mission = organization.purpose?.trim()
    ? organization.purpose.trim()
    : organization.description?.trim()
      ? organization.description.trim()
      : CONFIGURED_MISSION_FALLBACK;

  const missionSource = organization.purpose?.trim()
    ? "organization.purpose"
    : organization.description?.trim()
      ? "organization.description"
      : "configuration";

  return {
    organizationName: organization.name,
    mission,
    missionSource,
    goals: goals.map((goal) => ({
      title: goal.title,
      description: goal.description,
      status: goal.status,
      priority: goal.priority,
    })),
    initiatives: initiatives.map((initiative) => ({
      title: initiative.title,
      description: initiative.description,
      status: initiative.status,
    })),
  };
}

export function purposeAgentRefFromDefinition(
  definition: AgentDefinition,
): PurposeAgentRef {
  const catalog = catalogEntryFor(definition.id);
  return {
    id: definition.id,
    name: definition.name,
    purpose: catalog?.purpose ?? definition.description,
    responsibilities: catalog?.capabilities ?? [definition.description],
  };
}
