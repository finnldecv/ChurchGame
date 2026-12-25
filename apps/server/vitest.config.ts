import { defineConfig } from "vitest/config";

// Used both from this folder and from the root vitest.config.ts, so there is one server project.
export default defineConfig({
  test: {
    name: "server",
    setupFiles: ["./src/testSetup.ts"],
  },
});
