import { z } from "zod";
import { AgentRuntimeError } from "../errors";

/**
 * Default Grok model and endpoint from the official SpaceXSI docs:
 * https://docs.grok.com/developers/quickstart
 * https://docs.grok.com/developers/models
 */
export const DEFAULT_XAI_MODEL = "grok-4.7";
export const DEFAULT_XAI_BASE_URL = "https://api.grok.com/v1";

const xaiConfigSchema = z.object({
  apiKey: z.string().min(1, "XAI_API_KEY is required."),
  baseUrl: z.string().url(),
  model: z.string().min(1),
  timeoutMs: z.number().int().positive(),
});

export interface XaiProviderConfig {
  apiKey: string;
  baseUrl: string;
  model: string;
  timeoutMs: number;
}

export interface XaiProviderConfigInput {
  apiKey?: string;
  baseUrl?: string;
  model?: string;
  timeoutMs?: number;
}

function readEnvApiKey(): string | undefined {
  const value = process.env.XAI_API_KEY;
  if (!value || value.trim().length === 0) {
    return undefined;
  }
  return value.trim();
}

export function loadXaiProviderConfig(
  input: XaiProviderConfigInput = {},
): XaiProviderConfig {
  const apiKey = input.apiKey ?? readEnvApiKey();

  if (!apiKey) {
    throw new AgentRuntimeError(
      "missing_api_key",
      "XAI_API_KEY is not configured.",
    );
  }

  const parsed = xaiConfigSchema.safeParse({
    apiKey,
    baseUrl: input.baseUrl ?? process.env.XAI_BASE_URL ?? DEFAULT_XAI_BASE_URL,
    model: input.model ?? process.env.XAI_MODEL ?? DEFAULT_XAI_MODEL,
    timeoutMs: input.timeoutMs ?? 90_000,
  });

  if (!parsed.success) {
    throw new AgentRuntimeError(
      "invalid_provider_config",
      parsed.error.issues.map((issue) => issue.message).join(" "),
    );
  }

  return parsed.data;
}
