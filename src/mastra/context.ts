import { RequestContext } from "@mastra/core/request-context";
import type { z } from "zod";
import type {
  AgentExecutionContext,
  AgentExecutionResult,
  ExecuteAgentRequest,
} from "@/agents/types";

export const SWINGX_EXECUTE_AGENT_KEY = "swingx.executeAgent";
export const SWINGX_EXECUTION_ID_KEY = "executionId";
export const SWINGX_AGENT_ID_KEY = "agentId";
export const SWINGX_ORGANIZATION_ID_KEY = "organizationId";
export const SWINGX_ORGANIZATIONAL_CONTEXT_KEY = "organizationalContext";
export const SWINGX_METADATA_KEY = "metadata";
export const SWINGX_DATABASE_AGENT_ID_KEY = "databaseAgentId";
export const SWINGX_OUTPUT_SCHEMA_KEY = "outputSchema";

export type SwingxExecuteAgent = (
  request: ExecuteAgentRequest,
) => Promise<AgentExecutionResult>;

export function createSwingxRequestContext(params: {
  executionId: string;
  agentId: string;
  context?: AgentExecutionContext;
  outputSchema?: z.ZodType;
  executeAgent?: SwingxExecuteAgent;
}): RequestContext {
  const requestContext = new RequestContext();
  requestContext.set(SWINGX_EXECUTION_ID_KEY, params.executionId);
  requestContext.set(SWINGX_AGENT_ID_KEY, params.agentId);

  if (params.context?.organizationId) {
    requestContext.set(SWINGX_ORGANIZATION_ID_KEY, params.context.organizationId);
  }
  if (params.context?.databaseAgentId) {
    requestContext.set(SWINGX_DATABASE_AGENT_ID_KEY, params.context.databaseAgentId);
  }
  if (params.context?.organizationalContext !== undefined) {
    requestContext.set(
      SWINGX_ORGANIZATIONAL_CONTEXT_KEY,
      params.context.organizationalContext,
    );
  }
  if (params.context?.metadata) {
    requestContext.set(SWINGX_METADATA_KEY, params.context.metadata);
  }
  if (params.outputSchema) {
    requestContext.set(SWINGX_OUTPUT_SCHEMA_KEY, params.outputSchema);
  }
  if (params.executeAgent) {
    requestContext.set(SWINGX_EXECUTE_AGENT_KEY, params.executeAgent);
  }

  return requestContext;
}

export function readRequestContextValue<T>(
  requestContext: RequestContext | undefined,
  key: string,
): T | undefined {
  if (!requestContext) {
    return undefined;
  }
  return requestContext.get(key) as T | undefined;
}
