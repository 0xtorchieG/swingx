import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  test: {
    environment: "node",
    include: [
      "src/agents/**/*.test.ts",
      "src/lib/tools/**/*.test.ts",
      "src/lib/interaction-model.test.ts",
    ],
  },
  resolve: {
    alias: {
      "@": path.resolve(rootDir, "./src"),
      "server-only": path.resolve(
        rootDir,
        "./src/agents/test-support/server-only.ts",
      ),
    },
  },
});
