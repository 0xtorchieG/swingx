export function toJsonValue(value: unknown): unknown {
  try {
    return JSON.parse(JSON.stringify(value ?? null)) as unknown;
  } catch {
    return { ok: false, error: "Tool output was not serializable." };
  }
}

export function serializeToolOutput(value: unknown): string {
  return JSON.stringify(toJsonValue(value));
}

export function parseToolArguments(raw: unknown): unknown {
  if (typeof raw !== "string") {
    return raw;
  }

  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return {};
  }

  return JSON.parse(trimmed) as unknown;
}
