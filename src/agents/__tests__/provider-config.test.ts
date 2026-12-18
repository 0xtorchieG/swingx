import { afterEach, describe, expect, it } from "vitest";
import { AgentRuntimeError } from "../errors";
import {
  DEFAULT_XAI_BASE_URL,
  DEFAULT_XAI_MODEL,
  loadXaiProviderConfig,
} from "../providers/config";

const originalKey = process.env.XAI_API_KEY;
const originalModel = process.env.XAI_MODEL;
const originalBaseUrl = process.env.XAI_BASE_URL;

afterEach(() => {
  if (originalKey === undefined) {
    delete process.env.XAI_API_KEY;
  } else {
    process.env.XAI_API_KEY = originalKey;
  }

  if (originalModel === undefined) {
    delete process.env.XAI_MODEL;
  } else {
    process.env.XAI_MODEL = originalModel;
  }

  if (originalBaseUrl === undefined) {
    delete process.env.XAI_BASE_URL;
  } else {
    process.env.XAI_BASE_URL = originalBaseUrl;
  }
});

describe("xAI provider configuration", () => {
  it("loads the official default model and base URL", () => {
    process.env.XAI_API_KEY = "test-key";
    delete process.env.XAI_MODEL;
    delete process.env.XAI_BASE_URL;

    const config = loadXaiProviderConfig();

    expect(config.apiKey).toBe("test-key");
    expect(config.model).toBe(DEFAULT_XAI_MODEL);
    expect(config.baseUrl).toBe(DEFAULT_XAI_BASE_URL);
    expect(config.model).toBe("grok-4.7");
    expect(config.baseUrl).toBe("https://api.grok.com/v1");
    expect(config.timeoutMs).toBe(90_000);
  });

  it("allows model and base URL overrides", () => {
    const config = loadXaiProviderConfig({
      apiKey: "test-key",
      model: "grok-4.7",
      baseUrl: "https://us.api.grok.com/v1",
      timeoutMs: 12_000,
    });

    expect(config.model).toBe("grok-4.7");
    expect(config.baseUrl).toBe("https://us.api.grok.com/v1");
    expect(config.timeoutMs).toBe(12_000);
  });

  it("throws a typed error when the API key is missing", () => {
    delete process.env.XAI_API_KEY;

    try {
      loadXaiProviderConfig();
      throw new Error("expected missing_api_key");
    } catch (error) {
      expect(error).toBeInstanceOf(AgentRuntimeError);
      expect((error as AgentRuntimeError).code).toBe("missing_api_key");
    }
  });

  it("throws for an invalid base URL", () => {
    try {
      loadXaiProviderConfig({ apiKey: "test-key", baseUrl: "not-a-url" });
      throw new Error("expected invalid_provider_config");
    } catch (error) {
      expect(error).toBeInstanceOf(AgentRuntimeError);
      expect((error as AgentRuntimeError).code).toBe("invalid_provider_config");
    }
  });
});
