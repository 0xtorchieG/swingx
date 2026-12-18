import { AgentRuntimeError } from "../errors";
import { assertLifecycleTransition } from "./lifecycle";
import type { ExecutionPersistence, ExecutionRecord } from "./types";

export class MemoryExecutionPersistence implements ExecutionPersistence {
  private readonly records = new Map<string, ExecutionRecord>();

  async create(record: ExecutionRecord): Promise<void> {
    if (this.records.has(record.id)) {
      throw new AgentRuntimeError(
        "persistence_failure",
        `Execution already exists: ${record.id}`,
      );
    }

    this.records.set(record.id, { ...record });
  }

  async update(id: string, patch: Partial<ExecutionRecord>): Promise<void> {
    const current = this.records.get(id);
    if (!current) {
      throw new AgentRuntimeError(
        "persistence_failure",
        `Unknown execution: ${id}`,
      );
    }

    if (patch.status) {
      assertLifecycleTransition(current.status, patch.status);
    }

    this.records.set(id, { ...current, ...patch, id: current.id });
  }

  async get(id: string): Promise<ExecutionRecord | null> {
    const record = this.records.get(id);
    return record ? { ...record } : null;
  }

  list(): ExecutionRecord[] {
    return [...this.records.values()].map((record) => ({ ...record }));
  }
}
