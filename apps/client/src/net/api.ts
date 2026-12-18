import type { z } from "zod";
import { GUEST_PATH, apiErrorSchema, guestResponseSchema } from "@church/shared";
import { netConfig } from "./config";

/** `ws://host` → `http://host`, `wss://host` → `https://host`, no trailing slash. */
export function httpBaseUrl(serverUrl: string): string {
  return serverUrl.replace(/^ws(s?):/, "http$1:").replace(/\/+$/, "");
}

export class ApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export async function request<T>(
  path: string,
  schema: z.ZodType<T>,
  init: RequestInit,
  baseUrl = httpBaseUrl(netConfig.serverUrl),
): Promise<T> {
  const res = await fetch(`${baseUrl}${path}`, init);
  const body: unknown = await res.json().catch(() => undefined);
  if (!res.ok) {
    const parsed = apiErrorSchema.safeParse(body);
    throw parsed.success
      ? new ApiError(parsed.data.error.code, parsed.data.error.message, res.status)
      : new ApiError("UNKNOWN", `Request failed (${res.status})`, res.status);
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new ApiError("BAD_RESPONSE", "Unexpected server response", res.status);
  return parsed.data;
}

/** Asks the server for a new guest token. */
export async function requestGuestToken(): Promise<string> {
  const { data } = await request(GUEST_PATH, guestResponseSchema, { method: "POST" });
  return data.token;
}
