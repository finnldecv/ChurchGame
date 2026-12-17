import { z } from "zod";
import { CHAT_MAX_LENGTH } from "./constants";
import { PLAYER_ANIMATIONS } from "./movement";

/**
 * Message names. Client → server: `move`, `chat`. Server → client: `positionCorrection`,
 * `chatMessage`, `chatRejected`.
 */
export const MESSAGE = {
  move: "move",
  positionCorrection: "positionCorrection",
  chat: "chat",
  chatMessage: "chatMessage",
  chatRejected: "chatRejected",
} as const;

export type MessageName = (typeof MESSAGE)[keyof typeof MESSAGE];

// Types only. Range and speed checks belong to the server (movementValidator).
export const moveMessageSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
  z: z.number().finite(),
  rotY: z.number().finite(),
  anim: z.enum(PLAYER_ANIMATIONS),
  /**
   * Set by the client after a local respawn or spawn teleport, so the server does not read the
   * jump as speeding. Honoured only for positions inside the courtyard.
   */
  teleport: z.literal(true).optional(),
});

export type MoveMessage = z.infer<typeof moveMessageSchema>;

/** Server → client: "your last move was rejected, go back to this pose". */
export const positionCorrectionSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
  z: z.number().finite(),
  rotY: z.number().finite(),
});

export type PositionCorrection = z.infer<typeof positionCorrectionSchema>;

/**
 * Client → server: "say this to the room". Only a type and size check here; the server cleans,
 * rate limits and filters the text. The cap is looser than `CHAT_MAX_LENGTH` so an oversize
 * message fails early at the schema and the guard answers `too_long` for ordinary overruns.
 */
export const chatMessageRequestSchema = z.object({
  text: z.string().max(CHAT_MAX_LENGTH * 4),
});

export type ChatRequest = z.infer<typeof chatMessageRequestSchema>;

/** Why the server did not deliver a chat message. One fixed client string per reason. */
export const CHAT_REJECTION_REASONS = [
  "empty",
  "too_long",
  "rate_limited",
  "slow_mode",
  "duplicate",
] as const;

export type ChatRejectionReason = (typeof CHAT_REJECTION_REASONS)[number];

/** Server → everyone in the room (the sender included): a delivered, already filtered message. */
export const chatMessageSchema = z.object({
  /** Per-room counter as a string. Stable key for the log and for reports. */
  id: z.string(),
  /** Session id of the sender, as in `state.players`. */
  senderId: z.string(),
  /** The sender's current display name, written by the server. */
  name: z.string(),
  /** The filtered text. Plain text, never HTML. */
  text: z.string(),
  /** Server time, ms since the epoch. */
  at: z.number().finite(),
});

export type ChatMessage = z.infer<typeof chatMessageSchema>;

/** Server → the sender only: the message was not delivered. */
export const chatRejectedSchema = z.object({
  reason: z.enum(CHAT_REJECTION_REASONS),
  /** For `slow_mode`: how long until the next message may go, in ms. */
  retryAfterMs: z.number().finite().nonnegative().optional(),
});

export type ChatRejected = z.infer<typeof chatRejectedSchema>;
