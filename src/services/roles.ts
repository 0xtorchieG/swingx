import "server-only";

import { z } from "zod";
import type { OrganizationalRoleSummary } from "@/types/organizational-context";
import { getOrganizationContext } from "./context";
import { getServiceClient } from "./db";
import { queryList, uuidSchema } from "./rows";

const roleSchema = z.object({
  id: uuidSchema,
  name: z.string(),
  slug: z.string(),
  description: z.string().nullable(),
});

export async function listOrganizationalRoles(): Promise<OrganizationalRoleSummary[]> {
  const context = await getOrganizationContext();
  const client = getServiceClient();
  const [roles, assignments] = await Promise.all([
    queryList(
      "Load organizational roles",
      roleSchema,
      client
        .from("organizational_roles")
        .select("id, name, slug, description")
        .eq("organization_id", context.organizationId)
        .order("name", { ascending: true }),
    ),
    queryList(
      "Load role assignment counts",
      z.object({ role_id: uuidSchema }),
      client
        .from("organizational_role_assignments")
        .select("role_id")
        .eq("organization_id", context.organizationId),
    ),
  ]);
  const counts = new Map<string, number>();

  for (const assignment of assignments) {
    counts.set(assignment.role_id, (counts.get(assignment.role_id) ?? 0) + 1);
  }

  return roles.map((role) => ({
    id: role.id,
    name: role.name,
    slug: role.slug,
    description: role.description,
    assigneeCount: counts.get(role.id) ?? 0,
  }));
}
