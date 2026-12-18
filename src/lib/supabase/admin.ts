import "server-only";

import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/types/database";
import { getPublicSupabaseEnv } from "./env";

const serviceRoleEnvSchema = z.object({
  serviceRoleKey: z
    .string()
    .min(1, "SUPABASE_SERVICE_ROLE_KEY is required for the admin client."),
});

function getServiceRoleKey(): string {
  const parsed = serviceRoleEnvSchema.safeParse({
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  });

  if (!parsed.success) {
    throw new Error(parsed.error.issues.map((issue) => issue.message).join(" "));
  }

  return parsed.data.serviceRoleKey;
}

export function createServiceRoleClient() {
  const { url } = getPublicSupabaseEnv();

  // This client bypasses Row Level Security. Callers in src/services must
  // authorize the acting user or agent before any write.
  return createClient<Database>(url, getServiceRoleKey(), {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
