import "dotenv/config";
import { defineConfig } from "prisma/config";

// Used by the Prisma CLI only (generate, migrate). The server reads DATABASE_URL in config.ts.
// `generate` needs no database, so a missing URL must not stop it.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations", seed: "tsx prisma/seed.ts" },
  datasource: { url: process.env.DATABASE_URL ?? "" },
});
