import type { z } from "zod";

export interface AgentToolContext {
  executionId: string;
  agentId: string;
  organizationId?: string;
  organizationalContext?: unknown;
  metadata?: Record<string, unknown>;
}

export interface ToolDefinition<TSchema extends z.ZodType = z.ZodType> {
  name: string;
  description: string;
  inputSchema: TSchema;
  execute: (
    input: z.infer<TSchema>,
    context: AgentToolContext,
  ) => Promise<unknown> | unknown;
  metadata?: Record<string, unknown>;
}

export interface ToolExecutionSuccess {
  ok: true;
  data: unknown;
}

export interface ToolExecutionFailure {
  ok: false;
  error: {
    code: "malformed_tool_arguments" | "tool_execution_failure" | "unknown_tool";
    message: string;
  };
}

export type ToolExecutionOutcome = ToolExecutionSuccess | ToolExecutionFailure;
