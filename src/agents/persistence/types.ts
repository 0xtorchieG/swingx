import type { PublicAgentError } from "../errors";
import type {
  AgentExecutionResult,
  AgentExecutionStatus,
} from "../types";

export interface ExecutionRecord {
  id: string;
  agentId: string;
  status: AgentExecutionStatus;
  startedAt: string;
  completedAt: string | null;
  input: unknown;
  organizationId?: string;
  databaseAgentId?: string;
  result: AgentExecutionResult | null;
  error: PublicAgentError | null;
}

export interface ExecutionPersistence {
  create(record: ExecutionRecord): Promise<void>;
  update(id: string, patch: Partial<ExecutionRecord>): Promise<void>;
  get(id: string): Promise<ExecutionRecord | null>;
}
