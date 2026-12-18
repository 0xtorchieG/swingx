import type { z } from "zod";
import type { PublicAgentError } from "./errors";

export type AgentExecutionStatus =
  | "pending"
  | "running"
  | "completed"
  | "failed"
  | "cancelled";

export interface AgentModelConfig {
  provider: string;
  model: string;
  temperature?: number;
  maxOutputTokens?: number;
}

export interface AgentExecutionConfig {
  maxIterations: number;
  timeoutMs: number;
}

export interface AgentDefinition {
  id: string;
  name: string;
  description: string;
  instructions: string;
  model: AgentModelConfig;
  tools: string[];
  execution: AgentExecutionConfig;
  outputSchema?: z.ZodType;
}

export interface AgentDefinitionInput {
  id: string;
  name: string;
  description: string;
  instructions: string;
  model: AgentModelConfig;
  tools?: string[];
  execution?: Partial<AgentExecutionConfig>;
  outputSchema?: z.ZodType;
}

export interface ExecuteAgentRequest {
  agentId: string;
  input: string | Record<string, unknown>;
  context?: AgentExecutionContext;
  signal?: AbortSignal;
  outputSchema?: z.ZodType;
}

export interface AgentExecutionContext {
  organizationId?: string;
  /**
   * UUID of the `agents` row used when a later adapter persists to `agent_runs`.
   * Runtime definition IDs are stable strings and are not database identifiers.
   */
  databaseAgentId?: string;
  /**
   * Shared organizational snapshot supplied by the caller.
   * Ticket 03 owns loading this data; the runtime treats it as opaque facts.
   */
  organizationalContext?: unknown;
  metadata?: Record<string, unknown>;
}

export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export type ToolCallStatus = "succeeded" | "failed";

export interface ToolCallRecord {
  id: string;
  name: string;
  arguments: unknown;
  result: unknown;
  status: ToolCallStatus;
  startedAt: string;
  completedAt: string;
  durationMs: number;
  error?: PublicAgentError;
}

export interface AgentPurposeAlignmentView {
  outcome: "aligned" | "adjacent" | "out_of_scope" | "unclear";
  explanation: string;
  alternative: string | null;
}

export interface AgentExecutionResult {
  executionId: string;
  agentId: string;
  status: AgentExecutionStatus;
  startedAt: string;
  completedAt: string | null;
  response: string | null;
  output: unknown;
  toolCalls: ToolCallRecord[];
  error: PublicAgentError | null;
  provider: string;
  model: string;
  usage: TokenUsage | null;
  iterations: number;
  purposeAlignment?: AgentPurposeAlignmentView | null;
}

export type { AgentToolContext } from "@/lib/tools/types";

export const DEFAULT_MAX_ITERATIONS = 8;
export const DEFAULT_EXECUTION_TIMEOUT_MS = 60_000;
