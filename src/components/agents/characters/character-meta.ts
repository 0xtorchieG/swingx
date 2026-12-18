export type AgentCharacterId = "coordinator" | "planner" | "communications" | "generic";

export function resolveAgentCharacter(input: {
  definitionId?: string | null;
  name?: string | null;
}): AgentCharacterId {
  const key = `${input.definitionId ?? ""} ${input.name ?? ""}`.toLowerCase();

  if (key.includes("coordinator")) {
    return "coordinator";
  }

  if (key.includes("planner") || key.includes("event")) {
    return "planner";
  }

  if (key.includes("communication")) {
    return "communications";
  }

  return "generic";
}
