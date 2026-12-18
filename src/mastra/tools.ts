import { createTool } from "@mastra/core/tools";
import type { RequestContext } from "@mastra/core/request-context";
import { executeTool } from "@/lib/tools/execute";
import type { AgentToolContext, ToolDefinition } from "@/lib/tools/types";
import { ToolRegistry } from "@/lib/tools/registry";
import {
  SWINGX_AGENT_ID_KEY,
  SWINGX_EXECUTION_ID_KEY,
  SWINGX_METADATA_KEY,
  SWINGX_ORGANIZATION_ID_KEY,
  SWINGX_ORGANIZATIONAL_CONTEXT_KEY,
  readRequestContextValue,
} from "./context";

function toolContextFromRequest(
  requestContext: RequestContext | undefined,
): AgentToolContext {
  return {
    executionId:
      readRequestContextValue<string>(requestContext, SWINGX_EXECUTION_ID_KEY) ??
      "unknown",
    agentId:
      readRequestContextValue<string>(requestContext, SWINGX_AGENT_ID_KEY) ??
      "unknown",
    organizationId: readRequestContextValue<string>(
      requestContext,
      SWINGX_ORGANIZATION_ID_KEY,
    ),
    organizationalContext: readRequestContextValue<unknown>(
      requestContext,
      SWINGX_ORGANIZATIONAL_CONTEXT_KEY,
    ),
    metadata: readRequestContextValue<Record<string, unknown>>(
      requestContext,
      SWINGX_METADATA_KEY,
    ),
  };
}

/**
 * Adapt a SwingX tool so Mastra can call it. Execution still goes through
 * `executeTool` → the original service function. Tools never touch Supabase.
 */
export function toMastraTool(tool: ToolDefinition) {
  return createTool({
    id: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
    execute: async (input, context) => {
      const outcome = await executeTool(
        tool,
        input,
        toolContextFromRequest(context?.requestContext),
      );

      if (!outcome.ok) {
        return outcome;
      }

      return outcome.data;
    },
  });
}

export function toMastraToolMap(
  tools: ToolRegistry,
  allowlist: readonly string[],
): Record<string, ReturnType<typeof toMastraTool>> {
  const mapped: Record<string, ReturnType<typeof toMastraTool>> = {};

  for (const name of allowlist) {
    mapped[name] = toMastraTool(tools.require(name));
  }

  return mapped;
}

export function allMastraTools(
  tools: ToolRegistry,
): Record<string, ReturnType<typeof toMastraTool>> {
  const mapped: Record<string, ReturnType<typeof toMastraTool>> = {};
  for (const tool of tools.list()) {
    mapped[tool.name] = toMastraTool(tool);
  }
  return mapped;
}
