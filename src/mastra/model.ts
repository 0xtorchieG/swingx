import type { MastraModelConfig } from "@mastra/core/llm";
import { AgentRuntimeError } from "@/agents/errors";
import {
  DEFAULT_XAI_BASE_URL,
  loadXaiProviderConfig,
} from "@/agents/providers/config";
import { createXaiProvider, type XaiProvider } from "@/agents/providers/xai";
import type { AgentDefinition } from "@/agents/types";
import { createScriptedMastraModel } from "./scripted-model";

const xaiProviders = new Map<string, XaiProvider>();

function xaiProviderFor(model: string): XaiProvider {
  const cached = xaiProviders.get(model);
  if (cached) {
    return cached;
  }

  const provider = createXaiProvider({ model });
  xaiProviders.set(model, provider);
  return provider;
}

/**
 * Mastra's native xAI router talks to `https://api.x.ai/v1` by default and, with
 * `api: "responses"`, emits Responses `item_reference` items that
 * `https://api.grok.com/v1` rejects (HTTP 422). SwingX therefore keeps the
 * existing OpenAI Responses client (`XaiProvider`) and wraps it as a Mastra
 * LanguageModelV2 instead of using the native router for live Grok traffic.
 */
export function resolveSwingxMastraModel(
  definition: AgentDefinition,
  injected?: MastraModelConfig,
): MastraModelConfig {
  if (injected) {
    return injected;
  }

  if (definition.model.provider !== "xai") {
    throw new AgentRuntimeError(
      "invalid_provider_config",
      `Unsupported model provider: ${definition.model.provider}`,
    );
  }

  const config = loadXaiProviderConfig({ model: definition.model.model });
  return createScriptedMastraModel(xaiProviderFor(config.model), config.model);
}

export function mastraModelId(definition: AgentDefinition): string {
  return `${definition.model.provider}/${definition.model.model}`;
}

export { DEFAULT_XAI_BASE_URL };
