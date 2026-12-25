import { z } from "zod";
import { DEFAULT_SERVER_PORT } from "@church/shared";

const envSchema = z.object({
  VITE_SERVER_URL: z.url({ protocol: /^wss?$/ }).default(`ws://localhost:${DEFAULT_SERVER_PORT}`),
  // Clerk (Spec 49). Only the publishable key may reach the client (invariant 9).
  VITE_CLERK_PUBLISHABLE_KEY: z.preprocess(
    (value) => (value === "" ? undefined : value),
    z.string().startsWith("pk_", "must be a Clerk publishable key").optional(),
  ),
});

export function parseNetConfig(env: Record<string, unknown>) {
  const result = envSchema.safeParse(env);
  if (!result.success) {
    throw new Error(
      `Invalid client environment: ${result.error.issues
        .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
        .join("; ")}`,
    );
  }
  return {
    serverUrl: result.data.VITE_SERVER_URL,
    clerkPublishableKey: result.data.VITE_CLERK_PUBLISHABLE_KEY,
  };
}

export const netConfig = parseNetConfig(import.meta.env);
