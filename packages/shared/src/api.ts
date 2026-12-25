import { z } from "zod";
import { AUTH_TOKEN_MAX_LENGTH, GUEST_TOKEN_MAX_LENGTH } from "./constants";

export const GUEST_PATH = "/api/guest";
export const ACCOUNT_LINK_PATH = "/api/account/link";

/** Error codes used in `{ error: { code } }` REST responses. */
export const API_ERROR_CODE = {
  rateLimited: "RATE_LIMITED",
  notFound: "NOT_FOUND",
  unauthorized: "UNAUTHORIZED",
  validationError: "VALIDATION_ERROR",
  /** The caller tried to pray for their own prayer request. */
  ownRequest: "OWN_REQUEST",
  /** There is no database to answer with. */
  unavailable: "UNAVAILABLE",
  /** The caller is banned: reads still work, writes do not. */
  forbidden: "FORBIDDEN",
} as const;

export type ApiErrorCode = (typeof API_ERROR_CODE)[keyof typeof API_ERROR_CODE];

/** Reason sent by the room when it refuses a join because of the token. */
export const INVALID_TOKEN_MESSAGE = "invalid_token";

/**
 * Reason sent by the room when it refuses a join because the display name is not allowed.
 * A code of its own, so the client never mistakes it for a bad token (which clears the token).
 */
export const NAME_NOT_ALLOWED_MESSAGE = "name_not_allowed";

/**
 * Reason sent by the room when it refuses a join because the avatar is not a known preset and
 * color. A code of its own, so the client never mistakes it for a bad token.
 */
export const INVALID_AVATAR_MESSAGE = "invalid_avatar";

/** Reason sent by the room when it refuses a join because the player is banned. */
export const BANNED_MESSAGE = "banned";

/**
 * Reason sent by the room when it cannot check an account (no database). A code of its own: the
 * client keeps the session and offers guest play.
 */
export const ACCOUNT_UNAVAILABLE_MESSAGE = "account_unavailable";

/** A guest token or a session token. */
export const authTokenSchema = z.string().min(1).max(AUTH_TOKEN_MAX_LENGTH);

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

/** Body of `POST /api/account/link`. The session token is the bearer header. */
export const accountLinkRequestSchema = z.object({
  guestToken: guestTokenSchema.optional(),
});

export type AccountLinkRequest = z.infer<typeof accountLinkRequestSchema>;

export const accountLinkResponseSchema = z.object({
  data: z.object({ userId: z.uuid() }),
});
