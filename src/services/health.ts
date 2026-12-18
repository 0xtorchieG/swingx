import "server-only";

import type {
  ContextHealthCheck,
  ContextHealthReport,
} from "@/types/organizational-context";
import { DEMO_ORGANIZATION_ID, getDemoOrganizationContext } from "./context";
import { getServiceClient } from "./db";
import { DemoOrganizationMissingError } from "./errors";
import { queryCount } from "./rows";

export function summarizeContextHealth(
  organizationFound: boolean,
  checks: readonly ContextHealthCheck[],
): ContextHealthReport["status"] {
  if (!organizationFound) {
    return "unavailable";
  }

  return checks.every((check) => check.ok) ? "ok" : "degraded";
}

async function runCheck(
  name: string,
  run: () => Promise<{ ok: boolean; detail: string }>,
): Promise<ContextHealthCheck> {
  try {
    const result = await run();
    return { name, ok: result.ok, detail: result.detail };
  } catch (error) {
    console.error(`[swingx] health check ${name} failed.`);

    if (error instanceof DemoOrganizationMissingError) {
      return { name, ok: false, detail: error.message };
    }

    return { name, ok: false, detail: "This check could not be completed." };
  }
}

export async function getOrganizationalContextHealth(): Promise<ContextHealthReport> {
  const checkedAt = new Date().toISOString();

  try {
    const organization = await getDemoOrganizationContext();
    const client = getServiceClient();
    const count = (table: "organization_members" | "groups" | "group_memberships" | "social_relationships" | "goals" | "initiatives" | "agents", operation: string) =>
      queryCount(
        operation,
        client
          .from(table)
          .select("id", { count: "exact", head: true })
          .eq("organization_id", DEMO_ORGANIZATION_ID),
      );

    const checks = await Promise.all([
      runCheck("organization", async () => ({
        ok: organization.organizationId === DEMO_ORGANIZATION_ID && organization.name === "SwingX Rowing Club",
        detail:
          organization.name === "SwingX Rowing Club"
            ? organization.name
            : "The configured organization is not SwingX Rowing Club.",
      })),
      runCheck("members", async () => {
        const memberCount = await count("organization_members", "Count members");
        return {
          ok: memberCount >= 50,
          detail: `${memberCount} members`,
        };
      }),
      runCheck("groups", async () => {
        const groupCount = await count("groups", "Count groups");
        return { ok: groupCount >= 7, detail: `${groupCount} groups` };
      }),
      runCheck("group_memberships", async () => {
        const membershipCount = await count(
          "group_memberships",
          "Count group memberships",
        );
        return {
          ok: membershipCount > 0,
          detail: `${membershipCount} group memberships`,
        };
      }),
      runCheck("social_relationships", async () => {
        const relationshipCount = await count(
          "social_relationships",
          "Count social relationships",
        );
        return {
          ok: relationshipCount > 0,
          detail: `${relationshipCount} social relationships`,
        };
      }),
      runCheck("goals", async () => {
        const goalCount = await count("goals", "Count goals");
        return { ok: goalCount >= 1, detail: `${goalCount} goals` };
      }),
      runCheck("initiatives", async () => {
        const initiativeCount = await count("initiatives", "Count initiatives");
        return { ok: initiativeCount >= 1, detail: `${initiativeCount} initiatives` };
      }),
      runCheck("agents", async () => {
        const agentCount = await count("agents", "Count agents");
        return { ok: agentCount >= 3, detail: `${agentCount} agents` };
      }),
    ]);

    return {
      status: summarizeContextHealth(true, checks),
      checkedAt,
      organization: { id: organization.organizationId, name: organization.name },
      checks,
    };
  } catch (error) {
    console.error("[swingx] organizational context health check failed.");
    const detail =
      error instanceof DemoOrganizationMissingError
        ? error.message
        : "The demo organization could not be loaded.";

    return {
      status: "unavailable",
      checkedAt,
      organization: null,
      checks: [{ name: "organization", ok: false, detail }],
    };
  }
}
