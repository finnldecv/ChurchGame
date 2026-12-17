import { z } from "zod";
import { GUEST_TOKEN_MAX_LENGTH } from "./constants";

export const GUEST_PATH = "/api/guest";

/** Error codes used in `{ error: { code } }` REST responses. */
export const API_ERROR_CODE = {
  rateLimited: "RATE_LIMITED",
  notFound: "NOT_FOUND",
} as const;

/** Reason sent by the room when it refuses a join because of the token. */
export const INVALID_TOKEN_MESSAGE = "invalid_token";

export const guestTokenSchema = z.string().min(1).max(GUEST_TOKEN_MAX_LENGTH);

export const guestResponseSchema = z.object({
  data: z.object({
    token: guestTokenSchema,
    guestId: z.uuid(),
  }),
});

export type GuestResponse = z.infer<typeof guestResponseSchema>;

export const apiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
  }),
});
