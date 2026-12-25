import { CANDLE_FAILURES, type CandleFailure } from "@church/shared";

/** One fixed friendly line per refusal the server can give (no server text is ever shown). */
export const CANDLE_FAILURE_MESSAGES: Record<CandleFailure, string> = {
  slot_taken: "Someone just lit that spot. Please choose another candle.",
  limit_reached:
    "You already have as many candles burning as you can. Try again when one goes out.",
  too_far: "Walk a little closer to the stand to light a candle.",
  unknown_slot: "That candle spot isn't available.",
  rate_limited: "Please wait a moment before lighting another candle.",
  unavailable: "Candles can't be lit right now. Please try again later.",
  locked: "You haven't unlocked that candle yet.",
};

export const CANDLE_PRIVATE_NOTE = "Private: other players can't see it.";
export const CANDLE_PUBLIC_NOTE = "Public: other players can read it at the stand.";

/** The counter shows from this many characters, so a short note has no number beside it. */
export const CANDLE_COUNTER_FROM = 100;

/** "Candle 3" for a slot number from `candleSlotNumber`. */
export function candleSlotLabel(number: number): string {
  return number > 0 ? `Candle ${number}` : "Candle";
}

export function isCandleFailure(value: string): value is CandleFailure {
  return (CANDLE_FAILURES as readonly string[]).includes(value);
}
