import { describe, expect, it } from "vitest";
import { AgentRuntimeError } from "../errors";
import {
  mapExecutionToAgentRunInsert,
  mapRuntimeStatusToAgentRunStatus,
} from "../persistence/agent-runs";
import { assertLifecycleTransition } from "../persistence/lifecycle";
import { MemoryExecutionPersistence } from "../persistence/memory";
import type { ExecutionRecord } from "../persistence/types";
import type { AgentExecutionResult } from "../types";

function sampleResult(
  status: AgentExecutionResult["status"],
): AgentExecutionResult {
  return {
    executionId: "11111111-1111-4111-8111-111111111111",
    agentId: "runtime-probe",
    status,
    startedAt: "2026-01-01T00:00:00.000Z",
    completedAt:
      status === "running" || status === "pending"
        ? null
        : "2026-01-01T00:00:01.000Z",
    response: status === "completed" ? "done" : null,
    output: status === "completed" ? "done" : null,
    toolCalls: [
      {
        id: "call_1",
        name: "echo",
        arguments: { text: "hi" },
        result: { echoed: "hi" },
        status: "succeeded",
        startedAt: "2026-01-01T00:00:00.100Z",
        completedAt: "2026-01-01T00:00:00.200Z",
        durationMs: 100,
      },
    ],
    error: null,
    provider: "scripted",
    model: "grok-4.7",
    usage: { promptTokens: 4, completionTokens: 2, totalTokens: 6 },
    iterations: 2,
  };
}

function sampleRecord(
  status: ExecutionRecord["status"] = "pending",
): ExecutionRecord {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    agentId: "runtime-probe",
    status,
    startedAt: "2026-01-01T00:00:00.000Z",
    completedAt: null,
    input: "hello",
    organizationId: "a0000000-0000-4000-8000-000000000001",
    databaseAgentId: "b0000000-0000-4000-8000-000000000001",
    result: null,
    error: null,
  };
}

describe("execution persistence adapter", () => {
  it("creates, updates, and retrieves execution records", async () => {
    const persistence = new MemoryExecutionPersistence();
    const record = sampleRecord();

    await persistence.create(record);
    await persistence.update(record.id, {
      status: "running",
    });
    await persistence.update(record.id, {
      status: "completed",
      completedAt: "2026-01-01T00:00:01.000Z",
      result: sampleResult("completed"),
    });

    const stored = await persistence.get(record.id);
    expect(stored?.status).toBe("completed");
    expect(stored?.result?.response).toBe("done");
    expect(stored?.result?.usage?.totalTokens).toBe(6);
  });

  it("rejects invalid lifecycle transitions", async () => {
    const persistence = new MemoryExecutionPersistence();
    await persistence.create(sampleRecord("completed"));

    await expect(
      persistence.update("11111111-1111-4111-8111-111111111111", {
        status: "running",
      }),
    ).rejects.toBeInstanceOf(AgentRuntimeError);
  });

  it("maps runtime statuses onto agent_runs statuses", () => {
    expect(mapRuntimeStatusToAgentRunStatus("pending")).toBe("queued");
    expect(mapRuntimeStatusToAgentRunStatus("completed")).toBe("succeeded");
    expect(mapRuntimeStatusToAgentRunStatus("failed")).toBe("failed");
  });

  it("maps an execution onto the agent_runs insert shape", () => {
    const record = sampleRecord("completed");
    record.result = sampleResult("completed");
    record.completedAt = "2026-01-01T00:00:01.000Z";

    const row = mapExecutionToAgentRunInsert(record);

    expect(row.organization_id).toBe(record.organizationId);
    expect(row.agent_id).toBe(record.databaseAgentId);
    expect(row.tool_name).toBe("echo");
    expect(row.status).toBe("succeeded");
    expect(row.attempt.agent_definition_id).toBe("runtime-probe");
    expect(row.outcome).toMatchObject({
      response: "done",
      usage: { total_tokens: 6 },
    });
    expect(row.approval_required).toBe(false);
  });

  it("refuses to map a row without the database identifiers", () => {
    const record = sampleRecord();
    delete record.organizationId;

    expect(() => mapExecutionToAgentRunInsert(record)).toThrow(AgentRuntimeError);
  });
});

describe("execution lifecycle transitions", () => {
  it("allows pending -> running -> completed", () => {
    expect(() => assertLifecycleTransition("pending", "running")).not.toThrow();
    expect(() => assertLifecycleTransition("running", "completed")).not.toThrow();
  });

  it("allows running -> failed or cancelled", () => {
    expect(() => assertLifecycleTransition("running", "failed")).not.toThrow();
    expect(() => assertLifecycleTransition("running", "cancelled")).not.toThrow();
  });

  it("rejects completed -> running", () => {
    expect(() => assertLifecycleTransition("completed", "running")).toThrow(
      AgentRuntimeError,
    );
  });
});
