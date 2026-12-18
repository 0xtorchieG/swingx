export type AgentErrorCode =
  | "missing_api_key"
  | "invalid_provider_config"
  | "provider_timeout"
  | "provider_rate_limit"
  | "provider_api_error"
  | "invalid_model_response"
  | "malformed_tool_arguments"
  | "unknown_tool"
  | "tool_execution_failure"
  | "max_iterations_reached"
  | "max_duration_reached"
  | "persistence_failure"
  | "unknown_agent"
  | "invalid_input"
  | "cancelled"
  | "output_validation_failed";

export interface PublicAgentError {
  code: AgentErrorCode;
  message: string;
}

export class AgentRuntimeError extends Error {
  readonly code: AgentErrorCode;
  readonly causeError?: unknown;

  constructor(code: AgentErrorCode, message: string, cause?: unknown) {
    super(message);
    this.name = "AgentRuntimeError";
    this.code = code;
    this.causeError = cause;
  }

  toPublic(): PublicAgentError {
    return { code: this.code, message: this.message };
  }
}

export function toPublicError(error: unknown): PublicAgentError {
  if (error instanceof AgentRuntimeError) {
    return error.toPublic();
  }

  return {
    code: "provider_api_error",
    message: "Agent execution failed.",
  };
}

export function isAgentRuntimeError(error: unknown): error is AgentRuntimeError {
  return error instanceof AgentRuntimeError;
}
