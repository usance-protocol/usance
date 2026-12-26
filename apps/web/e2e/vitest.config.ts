import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } },
  test: { dir: "e2e", environment: "node", testTimeout: 900_000, hookTimeout: 900_000 },
});
