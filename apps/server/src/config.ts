import "dotenv/config";
import { z } from "zod";
import { DEFAULT_SERVER_PORT, MAX_PLAYERS_PER_ROOM } from "@church/shared";

const DEV_GUEST_TOKEN_SECRET = "development-only-guest-token-secret-do-not-use";

const envSchema = z
  .object({
    PORT: z.coerce.number().int().min(1).max(65535).default(DEFAULT_SERVER_PORT),
    CLIENT_ORIGIN: z.url().default("http://localhost:5173"),
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    GUEST_TOKEN_SECRET: z.string().min(32).optional(),
    // Development and tests only: lets the "room full" case be tried with a few tabs.
    MAX_PLAYERS_PER_ROOM_OVERRIDE: z.preprocess(
      (value) => (value === "" ? undefined : value),
      z.coerce.number().int().positive().optional(),
    ),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === "production" && !env.GUEST_TOKEN_SECRET) {
      ctx.addIssue({
        code: "custom",
        path: ["GUEST_TOKEN_SECRET"],
        message: "is required in production (at least 32 characters)",
      });
    }
    if (env.NODE_ENV === "production" && env.MAX_PLAYERS_PER_ROOM_OVERRIDE !== undefined) {
      ctx.addIssue({
        code: "custom",
        path: ["MAX_PLAYERS_PER_ROOM_OVERRIDE"],
        message: "must not be set in production",
      });
    }
  })
  .transform((env) => ({
    ...env,
    /** Room capacity: the shared value, unless the dev override is set. */
    MAX_PLAYERS_PER_ROOM: env.MAX_PLAYERS_PER_ROOM_OVERRIDE ?? MAX_PLAYERS_PER_ROOM,
    GUEST_TOKEN_SECRET: env.GUEST_TOKEN_SECRET ?? DEV_GUEST_TOKEN_SECRET,
  }));

function loadConfig() {
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    for (const issue of result.error.issues) {
      console.error(`Invalid environment variable ${issue.path.join(".")}: ${issue.message}`);
    }
    process.exit(1);
  }
  return result.data;
}

export const config = loadConfig();
