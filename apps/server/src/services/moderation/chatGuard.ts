import {
  CHAT_MAX_LENGTH,
  CHAT_RATE_LIMIT_BURST,
  CHAT_RATE_LIMIT_PER_SECOND,
  DUPLICATE_WINDOW_MS,
  type ChatRejectionReason,
} from "@church/shared";
import { createRateLimiter } from "../rateLimiter";
import { cleanText } from "./normalize";

/** The reasons are shared with the client, which maps each to a fixed notice. */
export type ChatRejection = ChatRejectionReason;

export type ChatCheck =
  { ok: true; text: string } | { ok: false; reason: ChatRejection; retryAfterMs?: number };

export interface ChatGuard {
  /** Cleans the text and decides if this client may send it now. Does not filter words. */
  checkChat(clientId: string, text: string): ChatCheck;
  forget(clientId: string): void;
}

interface Options {
  /** Clock in ms, injected for tests. */
  now?: () => number;
  /** Slow mode gap in seconds, read on every call so it can change while the server runs. */
  slowModeSeconds?: () => number;
}

interface Sent {
  at: number;
  text: string;
}

/** Pure apart from its own state. Order: empty, length, rate, slow mode, duplicate. */
export function createChatGuard({
  now = Date.now,
  slowModeSeconds = () => 0,
}: Options = {}): ChatGuard {
  const limiter = createRateLimiter({
    limitPerSecond: CHAT_RATE_LIMIT_PER_SECOND,
    burst: CHAT_RATE_LIMIT_BURST,
    now,
  });
  const lastSent = new Map<string, Sent>();

  return {
    checkChat(clientId, raw) {
      const text = cleanText(raw);
      if (text === "") return { ok: false, reason: "empty" };
      if ([...text].length > CHAT_MAX_LENGTH) return { ok: false, reason: "too_long" };
      if (!limiter.allow(clientId)) return { ok: false, reason: "rate_limited" };

      const t = now();
      const last = lastSent.get(clientId);
      const gapMs = slowModeSeconds() * 1000;
      if (last && gapMs > 0 && t - last.at < gapMs) {
        return { ok: false, reason: "slow_mode", retryAfterMs: gapMs - (t - last.at) };
      }
      if (last && last.text === text && t - last.at < DUPLICATE_WINDOW_MS) {
        return { ok: false, reason: "duplicate" };
      }
      lastSent.set(clientId, { at: t, text });
      return { ok: true, text };
    },
    forget(clientId) {
      limiter.forget(clientId);
      lastSent.delete(clientId);
    },
  };
}
