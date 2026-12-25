import { z } from "zod";
import { BLOCK_LIST_MAX, CHAT_MAX_LENGTH, MAX_PLAYERS_PER_ROOM } from "./constants";
import { CANDLE_FAILURES } from "./candles";
import { emoteNameSchema } from "./emotes";
import { PLAYER_ANIMATIONS } from "./movement";
import { REPORT_FAILURES, reportReasonSchema } from "./report";

/**
 * Message names. Client → server: `move`, `chat`, `emote`, `blockList`, `report`, `sit`, `stand`,
 * `lightCandle`, `friendRequest`. Server → client: `positionCorrection`, `chatMessage`, `chatRejected`,
 * `hiddenPlayers`, `reportResult`, `sitRejected`, `candleResult`,
 * `friendRequestResult`. The friend payloads are in `friends.ts`.
 */
export const MESSAGE = {
  move: "move",
  positionCorrection: "positionCorrection",
  chat: "chat",
  chatMessage: "chatMessage",
  chatRejected: "chatRejected",
  emote: "emote",
  blockList: "blockList",
  hiddenPlayers: "hiddenPlayers",
  report: "report",
  reportResult: "reportResult",
  sit: "sit",
  stand: "stand",
  sitRejected: "sitRejected",
  lightCandle: "lightCandle",
  candleResult: "candleResult",
  friendRequest: "friendRequest",
  friendRequestResult: "friendRequestResult",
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

/**
 * Client → server: "this is my whole block list". It replaces the server's copy. Only the
 * envelope is checked here (and a cap on its size); the server drops bad entries, its own
 * key and anything past `BLOCK_LIST_MAX` with `sanitizeBlockEntries`.
 */
export const blockListMessageSchema = z.object({
  entries: z.array(z.unknown()).max(BLOCK_LIST_MAX * 2),
});

/** What a client sends: a list of entries (`BlockEntry` from `blockList.ts`). */
export interface BlockListMessage {
  entries: { key: string; mode: "mute" | "block" }[];
}

/**
 * Server → one client: session ids of everyone with a block between them and this client, in
 * either direction. It never says who blocked whom.
 */
export const hiddenPlayersSchema = z.object({
  ids: z.array(z.string()).max(MAX_PLAYERS_PER_ROOM),
});

export type HiddenPlayers = z.infer<typeof hiddenPlayersSchema>;

/**
 * Client → server: "report this player". `targetId` is a session id. The server turns it into a
 * guest id itself and builds the chat excerpt; the client sends nothing else.
 */
export const reportMessageSchema = z.object({
  targetId: z.string().min(1).max(64),
  reason: reportReasonSchema,
});

export type ReportMessage = z.infer<typeof reportMessageSchema>;

/** Server → the reporter only. `reason` is set when `ok` is false. */
export const reportResultSchema = z.object({
  ok: z.boolean(),
  reason: z.enum(REPORT_FAILURES).optional(),
});

export type ReportResult = z.infer<typeof reportResultSchema>;

/**
 * Client → server: "play this emote" (or, for a held emote that is already playing, stop it).
 * No server → client message: `Player.emote` in the room state is the broadcast.
 */
export const emoteMessageSchema = z.object({
  emote: emoteNameSchema,
});

export type EmoteMessage = z.infer<typeof emoteMessageSchema>;

/**
 * Client → server: "seat me in this pew or bench". The id is the furniture's, from the
 * interactable the player used. Never a seat id: the server picks the seat (Spec 23).
 */
export const sitMessageSchema = z
  .object({
    furnitureId: z.string().min(1).max(64),
  })
  .strict();

export type SitMessage = z.infer<typeof sitMessageSchema>;

/** Client → server: "let me stand up". Carries nothing. */
export const standMessageSchema = z.object({}).strict();

export type StandMessage = z.infer<typeof standMessageSchema>;

/** Why the server did not seat a player. A fixed vocabulary: the client has one line of text per reason. */
export const SIT_REJECTION_REASONS = ["full", "too_far", "unknown", "already_seated"] as const;

export type SitRejectionReason = (typeof SIT_REJECTION_REASONS)[number];

/** Server → the sitter only. Success has no reply: `Player.seatId` in the state is the answer. */
export const sitRejectedSchema = z.object({
  furnitureId: z.string().max(64),
  reason: z.enum(SIT_REJECTION_REASONS),
});

export type SitRejected = z.infer<typeof sitRejectedSchema>;

/** Server → the player who tried to light a candle. Success is also visible in `state.candles`. */
export const candleResultSchema = z.object({
  ok: z.boolean(),
  reason: z.enum(CANDLE_FAILURES).optional(),
});

export type CandleResult = z.infer<typeof candleResultSchema>;
