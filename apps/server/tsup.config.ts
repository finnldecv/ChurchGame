import { cpSync } from "node:fs";
import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm"],
  target: "node24",
  noExternal: ["@church/shared"],
  clean: true,
  // The word lists are data files read at startup; the bundle needs them next to it.
  onSuccess: async () => {
    cpSync("src/services/moderation/wordlists", "dist/wordlists", { recursive: true });
  },
});
