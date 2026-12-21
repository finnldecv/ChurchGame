import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    projects: [
      { test: { name: "shared", root: "packages/shared" } },
      { test: { name: "client", root: "apps/client" } },
      { test: { name: "server", root: "apps/server" } },
      { test: { name: "tools", root: "tools/asset-pipeline", testTimeout: 60_000 } },
    ],
  },
});
