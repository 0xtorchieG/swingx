const SECRET_KEY_PATTERN =
  /api[_-]?key|secret|password|token|authorization|service[_-]?role|credential/i;

export type AgentLogLevel = "info" | "warn" | "error";

export interface AgentLogEvent {
  level: AgentLogLevel;
  event: string;
  executionId?: string;
  agentId?: string;
  provider?: string;
  model?: string;
  status?: string;
  iterations?: number;
  durationMs?: number;
  toolName?: string;
  toolCallId?: string;
  errorCode?: string;
  details?: Record<string, unknown>;
}

export interface AgentLogger {
  log(event: AgentLogEvent): void;
}

export function redactSecrets(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(redactSecrets);
  }

  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, nested]) => [
        key,
        SECRET_KEY_PATTERN.test(key) ? "[redacted]" : redactSecrets(nested),
      ]),
    );
  }

  return value;
}

export function createConsoleAgentLogger(
  write: (line: string) => void = (line) => {
    console.info(line);
  },
): AgentLogger {
  return {
    log(event) {
      const payload = redactSecrets({
        source: "swingx.agent_runtime",
        timestamp: new Date().toISOString(),
        ...event,
      });
      write(JSON.stringify(payload));
    },
  };
}

export const silentLogger: AgentLogger = {
  log() {
    // Intentionally empty for tests.
  },
};
