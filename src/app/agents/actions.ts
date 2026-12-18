"use server";

import { isOrganizationalAgentDefinitionId } from "@/agents/organizational/catalog";
import { toInvocationView, type AgentInvocationView } from "@/agents/organizational/public";
import { createOrganizationalRuntime } from "@/agents/organizational/runtime";
import { AgentRuntimeError, toPublicError, type AgentErrorCode } from "@/agents/errors";
import { getOrganizationContext } from "@/services/context";
import { getOrganizationalAgentByDefinitionId } from "@/services/agents";
import { OrganizationalInputError, OrganizationalNotFoundError } from "@/services/errors";

const MAX_INPUT_LENGTH = 4_000;

export async function invokeOrganizationalAgent(
  definitionId: string,
  _previous: AgentInvocationView | null,
  formData: FormData,
): Promise<AgentInvocationView> {
  const raw = formData.get("input");
  const input = typeof raw === "string" ? raw.trim() : "";

  if (!isOrganizationalAgentDefinitionId(definitionId)) {
    return failureView("unknown_agent", "Unknown organizational agent.");
  }

  if (!input) {
    return failureView("invalid_input", "Enter a request for the agent.");
  }

  if (input.length > MAX_INPUT_LENGTH) {
    return failureView(
      "invalid_input",
      `Keep the request under ${MAX_INPUT_LENGTH} characters.`,
    );
  }

  try {
    const [organization, agent] = await Promise.all([
      getOrganizationContext(),
      getOrganizationalAgentByDefinitionId(definitionId),
    ]);
    const runtime = createOrganizationalRuntime();
    const result = await runtime.executeAgent({
      agentId: definitionId,
      input,
      context: {
        organizationId: organization.organizationId,
        databaseAgentId: agent.agentId,
      },
    });

    return toInvocationView(result);
  } catch (error) {
    if (
      error instanceof OrganizationalInputError ||
      error instanceof OrganizationalNotFoundError
    ) {
      return failureView("invalid_input", error.message);
    }

    if (error instanceof AgentRuntimeError) {
      return failureView(error.code, error.message);
    }

    const publicError = toPublicError(error);
    return failureView(publicError.code, publicError.message);
  }
}

function failureView(code: AgentErrorCode, message: string): AgentInvocationView {
  const now = new Date().toISOString();

  return {
    executionId: "",
    agentId: "",
    status: "failed",
    response: null,
    toolCalls: [],
    error: { code, message },
    iterations: 0,
    startedAt: now,
    completedAt: now,
    purposeAlignment: null,
  };
}
