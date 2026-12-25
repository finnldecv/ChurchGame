import { z } from "zod";
import { CANDLE_SLOTS } from "./furniture";

// The candle stand (Spec 25). Candles are world-wide: one registry, every hall shows it.

/** How long a candle burns, in hours (server clock). */
export const CANDLE_LIFETIME_HOURS = 24;
/** Longest intention kept, in characters, after the filter. */
export const CANDLE_INTENTION_MAX_LENGTH = 140;
/** Active candles one guest may have at once, across all their sessions. Open question: the plan sets no limit. */
export const CANDLES_PER_GUEST_MAX = 3;
/** `lightCandle` messages per second per client (sustained), and the burst. */
export const CANDLE_RATE_LIMIT_PER_SECOND = 0.2;
export const CANDLE_RATE_LIMIT_BURST = 2;
/** How often a room prunes expired candles and reconciles its state, in seconds (`this.clock`). */
export const CANDLE_EXPIRY_CHECK_SECONDS = 30;
/** The server waits this long, in ms, for the saved candles when a room is created. */
export const CANDLE_LOAD_TIMEOUT_MS = 3000;
/** After a failed load of the saved candles, the next try is at least this many ms later. */
export const CANDLE_LOAD_RETRY_MS = 30_000;

export const CANDLE_LIFETIME_MS = CANDLE_LIFETIME_HOURS * 60 * 60 * 1000;

/** Ids of the 12 slots on the stand, in order (`slot:chapel-1-01` ...). */
export const CANDLE_SLOT_IDS: readonly string[] = CANDLE_SLOTS.map((slot) => slot.id);

const SLOT_IDS: ReadonlySet<string> = new Set(CANDLE_SLOT_IDS);

export function isCandleSlotId(id: string): boolean {
  return SLOT_IDS.has(id);
}

/** The slot's number on the stand, 1 to 12, or 0 for an unknown id. */
export function candleSlotNumber(id: string): number {
  return CANDLE_SLOT_IDS.indexOf(id) + 1;
}

/**
 * Candle styles (Spec 52). Only today's candle so far. Ids are stored with candles: keep them
 * stable and never reuse one.
 */
export const CANDLE_STYLES = [{ id: "classic", label: "Classic" }] as const;

export type CandleStyleId = (typeof CANDLE_STYLES)[number]["id"];

export const DEFAULT_CANDLE_STYLE: CandleStyleId = "classic";

const CANDLE_STYLE_IDS = CANDLE_STYLES.map((style) => style.id) as [
  CandleStyleId,
  ...CandleStyleId[],
];

/** The style with this id, or the classic one for an unknown id (a newer server). */
export function candleStyleFor(id: unknown): (typeof CANDLE_STYLES)[number] {
  return CANDLE_STYLES.find((style) => style.id === id) ?? CANDLE_STYLES[0];
}

/** Why a candle was not lit. A fixed vocabulary: the client has one line of text per reason. */
export const CANDLE_FAILURES = [
  "slot_taken",
  "limit_reached",
  "too_far",
  "unknown_slot",
  "rate_limited",
  "unavailable",
  "locked",
] as const;

export type CandleFailure = (typeof CANDLE_FAILURES)[number];

/** Trimmed, with every run of whitespace turned into one space. */
export function collapseWhitespace(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

/**
 * Client → server: "light a candle in this slot". `slotId` is only length-bounded here (the
 * service knows the real ids). The intention is cleaned here and filtered and cut by the server.
 * Private by default: `isPublic` is false unless sent as true, and a public flag with no text
 * is private.
 */
export const lightCandleSchema = z
  .object({
    slotId: z.string().min(1).max(64),
    intention: z
      .string()
      .max(CANDLE_INTENTION_MAX_LENGTH * 4)
      .optional(),
    isPublic: z.boolean().optional(),
    /** Missing means the classic candle (an older client). Whether it is unlocked is checked later. */
    styleId: z.enum(CANDLE_STYLE_IDS).optional(),
  })
  .strict()
  .transform((message) => {
    const intention = collapseWhitespace(message.intention ?? "");
    return {
      slotId: message.slotId,
      intention,
      isPublic: message.isPublic === true && intention !== "",
      styleId: message.styleId ?? DEFAULT_CANDLE_STYLE,
    };
  });

/** What the server works with after parsing. */
export type LightCandleRequest = z.output<typeof lightCandleSchema>;
/** What a client may send. */
export type LightCandleMessage = z.input<typeof lightCandleSchema>;
