import "server-only";

import { z } from "zod";
import type { OrganizationContext } from "@/types/organizational-context";
import { getServiceClient } from "./db";
import { DemoOrganizationMissingError, failQuery } from "./errors";
import { readRow, uuidSchema } from "./rows";

export const DEMO_ORGANIZATION_ID = "a0000000-0000-4000-8000-000000000001";

const organizationRowSchema = z.object({
  id: uuidSchema,
  name: z.string(),
  description: z.string().nullable(),
  purpose: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});

export function organizationContextFromRow(
  row: {
    id: string;
    name: string;
    description: string | null;
    purpose: string | null;
    createdAt: string;
    updatedAt: string;
  } | null,
  expectedOrganizationId: string,
): OrganizationContext {
  if (!row || row.id !== expectedOrganizationId) {
    throw new DemoOrganizationMissingError();
  }

  return {
    organizationId: row.id,
    name: row.name,
    description: row.description,
    purpose: row.purpose,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function getDemoOrganizationContext(): Promise<OrganizationContext> {
  const client = getServiceClient();
  const { data, error } = await client
    .from("organizations")
    .select("id, name, description, purpose, created_at, updated_at")
    .eq("id", DEMO_ORGANIZATION_ID)
    .maybeSingle();

  if (error) {
    failQuery(error, "Load demo organization");
  }

  const row = data
    ? readRow("Load demo organization", organizationRowSchema, data)
    : null;

  return organizationContextFromRow(
    row
      ? {
          id: row.id,
          name: row.name,
          description: row.description,
          purpose: row.purpose,
          createdAt: row.created_at,
          updatedAt: row.updated_at,
        }
      : null,
    DEMO_ORGANIZATION_ID,
  );
}

/**
 * Organization scope for every service in this layer.
 * Today this is the server-configured demo club. A future session resolver
 * can replace this function without changing the queries below it.
 */
export async function getOrganizationContext(): Promise<OrganizationContext> {
  return getDemoOrganizationContext();
}
