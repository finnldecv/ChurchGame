import { RECONNECT_GRACE_SECONDS } from "@church/shared";

/** Wait before the first retry, in ms. Each later wait doubles. */
export const RECONNECT_BASE_DELAY_MS = 1000;
/** Retries stop after this many attempts, even if the grace window is not over. */
export const RECONNECT_MAX_ATTEMPTS = 3;

/**
 * The waits before each reconnect attempt, in ms: 1 s, 2 s, 4 s. An attempt is only listed if it
 * starts inside the server's grace window, because after that the server has dropped the player
 * and a retry could never succeed.
 */
export function reconnectDelaysMs(graceSeconds: number = RECONNECT_GRACE_SECONDS): number[] {
  const delays: number[] = [];
  let elapsed = 0;
  for (let attempt = 0; attempt < RECONNECT_MAX_ATTEMPTS; attempt++) {
    const delay = RECONNECT_BASE_DELAY_MS * 2 ** attempt;
    if (elapsed + delay >= graceSeconds * 1000) break;
    delays.push(delay);
    elapsed += delay;
  }
  return delays;
}

/** The backoff function shape the SDK expects: `attempt` counts from 1. */
export function backoffFromDelays(delays: readonly number[]): (attempt: number) => number {
  return (attempt) => delays[Math.min(Math.max(attempt, 1), delays.length) - 1] ?? 0;
}
