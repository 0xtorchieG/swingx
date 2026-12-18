import { AgentRuntimeError } from "../errors";
import {
  getExecutionRecordById,
  upsertAgentRunFromExecution,
} from "@/services/agent-runs";
import { assertLifecycleTransition } from "./lifecycle";
import type { ExecutionPersistence, ExecutionRecord } from "./types";

/**
 * Writes execution lifecycle to `agent_runs` through the service layer.
 * The runtime never talks to Supabase itself.
 */
export function createDatabaseExecutionPersistence(): ExecutionPersistence {
  const local = new Map<string, ExecutionRecord>();

  return {
    async create(record) {
      if (local.has(record.id)) {
        throw new AgentRuntimeError(
          "persistence_failure",
          `Execution already exists: ${record.id}`,
        );
      }

      await upsertAgentRunFromExecution(record);
      local.set(record.id, { ...record });
    },

    async update(id, patch) {
      const current = local.get(id) ?? (await getExecutionRecordById(id));

      if (!current) {
        throw new AgentRuntimeError("persistence_failure", `Unknown execution: ${id}`);
      }

      if (patch.status) {
        assertLifecycleTransition(current.status, patch.status);
      }

      const next: ExecutionRecord = { ...current, ...patch, id: current.id };
      await upsertAgentRunFromExecution(next);
      local.set(id, next);
    },

    async get(id) {
      const cached = local.get(id);
      if (cached) {
        return { ...cached };
      }

      const stored = await getExecutionRecordById(id);
      if (stored) {
        local.set(id, stored);
      }

      return stored ? { ...stored } : null;
    },
  };
}
