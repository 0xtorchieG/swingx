import type { PublicAgentError } from "../errors";
import type { AgentExecutionResult, AgentExecutionStatus } from "../types";

export interface AgentToolActivity {
  id: string;
  name: string;
  status: "succeeded" | "failed";
  durationMs: number;
  error?: PublicAgentError;
}

export interface AgentInvocationView {
  executionId: string;
  agentId: string;
  status: AgentExecutionStatus;
  response: string | null;
  toolCalls: AgentToolActivity[];
  error: PublicAgentError | null;
  iterations: number;
  startedAt: string;
  completedAt: string | null;
  purposeAlignment?: {
    outcome: "aligned" | "adjacent" | "out_of_scope" | "unclear";
    explanation: string;
    alternative: string | null;
  } | null;
}

export function toInvocationView(result: AgentExecutionResult): AgentInvocationView {
  return {
    executionId: result.executionId,
    agentId: result.agentId,
    status: result.status,
    response: result.response,
    toolCalls: result.toolCalls.map((call) => ({
      id: call.id,
      name: call.name,
      status: call.status,
      durationMs: call.durationMs,
      error: call.error,
    })),
    error: result.error,
    iterations: result.iterations,
    startedAt: result.startedAt,
    completedAt: result.completedAt,
    purposeAlignment: result.purposeAlignment ?? null,
  };
}
