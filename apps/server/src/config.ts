import "dotenv/config";
import { z } from "zod";
import {
  CHAT_SLOW_MODE_MAX_SECONDS,
  DEFAULT_SERVER_PORT,
  MAX_PLAYERS_PER_ROOM,
} from "@church/shared";

const DEV_GUEST_TOKEN_SECRET = "development-only-guest-token-secret-do-not-use";

const envSchema = z
  .object({
    PORT: z.coerce.number().int().min(1).max(65535).default(DEFAULT_SERVER_PORT),
    CLIENT_ORIGIN: z.url().default("http://localhost:5173"),
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    GUEST_TOKEN_SECRET: z.string().min(32).optional(),
    // Reverse proxies in front of the server. Without this every visitor behind a host's proxy has
    // the same address, so they would all share one per-IP rate limit. 0 = no proxy.
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
    // PostgreSQL connection string. Optional in development: without it, reports answer
    // "unavailable" and everything else works. Required in production.
    DATABASE_URL: z.preprocess(
      (value) => (value === "" ? undefined : value),
      z
        .string()
        .regex(/^postgres(ql)?:\/\//, "must be a postgresql:// URL")
        .optional(),
    ),
    // Clerk secret key (Spec 49). Without it, accounts are off and everyone plays as a guest.
    CLERK_SECRET_KEY: z.preprocess(
      (value) => (value === "" ? undefined : value),
      z.string().startsWith("sk_", "must be a Clerk secret key").optional(),
    ),
    // Languages whose word lists the moderation filter loads. Each needs a `<code>.txt` file.
    MODERATION_LANGUAGES: z
      .string()
      .default("en,vi")
      .transform((value) =>
        value
          .split(",")
          .map((code) => code.trim().toLowerCase())
          .filter(Boolean),
      )
      .pipe(z.array(z.string().regex(/^[a-z]{2,3}$/, "must be language codes like en,vi")).min(1)),
    // Minimum gap between one player's chat messages, in seconds. 0 = slow mode off.
    CHAT_SLOW_MODE_SECONDS: z.preprocess(
      (value) => (value === "" ? undefined : value),
      z.coerce.number().int().min(0).max(CHAT_SLOW_MODE_MAX_SECONDS).default(0),
    ),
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
    if (env.NODE_ENV === "production" && !env.DATABASE_URL) {
      ctx.addIssue({
        code: "custom",
        path: ["DATABASE_URL"],
        message: "is required in production",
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
