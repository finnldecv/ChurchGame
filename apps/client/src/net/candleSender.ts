import type { LightCandleMessage } from "@church/shared";

// The only code that sends `lightCandle` (invariant 5). `connection.ts` points it at the joined
// room; the candle modal calls `sendLightCandle`. The server validates, limits and decides.

let active: ((message: LightCandleMessage) => void) | undefined;

export function setCandleSend(send: ((message: LightCandleMessage) => void) | undefined): void {
  active = send;
}

/** Asks the server to light a candle. False (nothing sent) when not joined. */
export function sendLightCandle(message: LightCandleMessage): boolean {
  if (!active) return false;
  active(message);
  return true;
}
