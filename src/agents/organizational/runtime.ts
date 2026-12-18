import { createOrganizationalToolRegistry } from "@/lib/tools/organizational";
import { createConsoleAgentLogger, silentLogger } from "../logger";
import { createDatabaseExecutionPersistence } from "../persistence/database";
import type { ExecutionPersistence } from "../persistence/types";
import type { ModelProvider } from "../providers/types";
import {
  allowAllPurposeEvaluator,
  createModelPurposeEvaluator,
  loadPurposeContext,
  seededRowingClubPurposeContext,
  type PurposeContext,
  type PurposeEvaluator,
} from "../purpose";
import { createAgentRuntime, type AgentRuntime } from "../runtime";
import { createOrganizationalAgentRegistry } from "./registry";

export interface OrganizationalRuntimeOptions {
  persistence?: ExecutionPersistence;
  provider?: ModelProvider;
  silent?: boolean;
  evaluatePurpose?: PurposeEvaluator;
  loadPurposeContext?: () => Promise<PurposeContext>;
}

export function createOrganizationalRuntime(
  options: OrganizationalRuntimeOptions = {},
): AgentRuntime {
  const evaluatePurpose =
    options.evaluatePurpose ??
    (options.provider
      ? allowAllPurposeEvaluator()
      : createModelPurposeEvaluator());
  const resolvePurposeContext =
    options.loadPurposeContext ??
    (options.provider
      ? async () => seededRowingClubPurposeContext()
      : loadPurposeContext);

  return createAgentRuntime({
    agents: createOrganizationalAgentRegistry(),
    tools: createOrganizationalToolRegistry(),
    persistence: options.persistence ?? createDatabaseExecutionPersistence(),
    logger: options.silent ? silentLogger : createConsoleAgentLogger(),
    provider: options.provider,
    evaluatePurpose,
    loadPurposeContext: resolvePurposeContext,
  });
}
