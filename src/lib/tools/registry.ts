import type { z } from "zod";
import { ToolRegistryError } from "./errors";
import type { ToolDefinition } from "./types";

export function createTool<TSchema extends z.ZodType>(
  definition: ToolDefinition<TSchema>,
): ToolDefinition<TSchema> {
  if (!definition.name.trim()) {
    throw new ToolRegistryError("Tool name is required.");
  }

  if (!/^[a-zA-Z0-9_-]+$/.test(definition.name)) {
    throw new ToolRegistryError(
      `Tool name must match [a-zA-Z0-9_-]+: ${definition.name}`,
    );
  }

  return definition;
}

export class ToolRegistry {
  private readonly tools = new Map<string, ToolDefinition>();

  register(tool: ToolDefinition): this {
    if (this.tools.has(tool.name)) {
      throw new ToolRegistryError(`Tool already registered: ${tool.name}`);
    }

    this.tools.set(tool.name, createTool(tool));
    return this;
  }

  get(name: string): ToolDefinition | undefined {
    return this.tools.get(name);
  }

  has(name: string): boolean {
    return this.tools.has(name);
  }

  list(): ToolDefinition[] {
    return [...this.tools.values()];
  }

  require(name: string): ToolDefinition {
    const tool = this.tools.get(name);
    if (!tool) {
      throw new ToolRegistryError(`Unknown tool: ${name}`);
    }
    return tool;
  }
}
