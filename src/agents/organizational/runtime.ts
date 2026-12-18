import { createOrganizationalToolRegistry } from "@/lib/tools/organizational";
import { createConsoleAgentLogger, silentLogger } from "../logger";
import { createDatabaseExecutionPersistence } from "../persistence/database";
import type { ExecutionPersistence } from "../persistence/types";
import type { ModelProvider } from "../providers/types";
import { createAgentRuntime, type AgentRuntime } from "../runtime";
import { createOrganizationalAgentRegistry } from "./registry";

export interface OrganizationalRuntimeOptions {
  persistence?: ExecutionPersistence;
  provider?: ModelProvider;
  silent?: boolean;
}

export function createOrganizationalRuntime(
  options: OrganizationalRuntimeOptions = {},
): AgentRuntime {
  return createAgentRuntime({
    agents: createOrganizationalAgentRegistry(),
    tools: createOrganizationalToolRegistry(),
    persistence: options.persistence ?? createDatabaseExecutionPersistence(),
    logger: options.silent ? silentLogger : createConsoleAgentLogger(),
    provider: options.provider,
  });
}
