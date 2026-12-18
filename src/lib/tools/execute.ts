import { z } from "zod";
import { parseToolArguments, toJsonValue } from "./serialize";
import type {
  AgentToolContext,
  ToolDefinition,
  ToolExecutionOutcome,
} from "./types";

function formatZodIssues(error: z.ZodError): string {
  return error.issues
    .map((issue) => {
      const path = issue.path.length > 0 ? issue.path.join(".") : "arguments";
      return `${path}: ${issue.message}`;
    })
    .join("; ");
}

export async function executeTool(
  tool: ToolDefinition,
  rawArguments: unknown,
  context: AgentToolContext,
): Promise<ToolExecutionOutcome> {
  let parsedArguments: unknown;

  try {
    parsedArguments = parseToolArguments(rawArguments);
  } catch {
    return {
      ok: false,
      error: {
        code: "malformed_tool_arguments",
        message: `Tool ${tool.name} received arguments that were not valid JSON.`,
      },
    };
  }

  const validation = tool.inputSchema.safeParse(parsedArguments);
  if (!validation.success) {
    return {
      ok: false,
      error: {
        code: "malformed_tool_arguments",
        message: `Tool ${tool.name} received invalid arguments. ${formatZodIssues(validation.error)}`,
      },
    };
  }

  try {
    const result = await tool.execute(validation.data, context);
    return { ok: true, data: toJsonValue(result) };
  } catch (error) {
    const message =
      error instanceof Error && error.message
        ? error.message
        : `Tool ${tool.name} failed.`;

    return {
      ok: false,
      error: {
        code: "tool_execution_failure",
        message,
      },
    };
  }
}
