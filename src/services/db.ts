import "server-only";

import { createServiceRoleClient } from "@/lib/supabase/admin";

export type ServiceClient = ReturnType<typeof createServiceRoleClient>;

export function getServiceClient(): ServiceClient {
  return createServiceRoleClient();
}
