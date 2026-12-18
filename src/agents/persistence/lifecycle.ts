import { AgentRuntimeError } from "../errors";
import type { AgentExecutionStatus } from "../types";

const ALLOWED_TRANSITIONS: Record<AgentExecutionStatus, AgentExecutionStatus[]> =
  {
    pending: ["running", "failed", "cancelled"],
    running: ["completed", "failed", "cancelled"],
    completed: [],
    failed: [],
    cancelled: [],
  };

export function assertLifecycleTransition(
  from: AgentExecutionStatus,
  to: AgentExecutionStatus,
): void {
  if (from === to) {
    return;
  }

  if (!ALLOWED_TRANSITIONS[from].includes(to)) {
    throw new AgentRuntimeError(
      "invalid_input",
      `Invalid execution lifecycle transition: ${from} -> ${to}`,
    );
  }
}

export function isTerminalStatus(status: AgentExecutionStatus): boolean {
  return status === "completed" || status === "failed" || status === "cancelled";
}
