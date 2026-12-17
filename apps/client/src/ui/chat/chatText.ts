import type { ChatRejectionReason } from "@church/shared";
import { CHAT_COUNTER_FROM, CHAT_UNREAD_BADGE_MAX } from "../../settings/chatSettings";

/**
 * Cuts `text` to `max` characters (code points, so emoji are not split) and ends it with an
 * ellipsis when something was cut. The result is at most `max` characters, ellipsis included.
 */
export function truncateForBubble(text: string, max: number): string {
  const chars = [...text];
  if (chars.length <= max) return text;
  return `${chars
    .slice(0, Math.max(0, max - 1))
    .join("")
    .trimEnd()}…`;
}

/** Characters as the server counts them (code points). */
export function chatLength(text: string): number {
  return [...text].length;
}

/** The "n / max" counter appears only when the text is getting long. */
export function showCounter(length: number): boolean {
  return length >= CHAT_COUNTER_FROM;
}

/** The unread badge text: "3", capped at "9+". Empty when nothing is unread. */
export function unreadLabel(unread: number): string {
  if (unread <= 0) return "";
  return unread > CHAT_UNREAD_BADGE_MAX ? `${CHAT_UNREAD_BADGE_MAX}+` : String(unread);
}

/**
 * One fixed client string per rejection reason. Never server text. `empty` has no notice.
 * `retryAfterMs` only matters for slow mode and is rounded up to whole seconds.
 */
export function noticeText(reason: ChatRejectionReason, retryAfterMs?: number): string {
  switch (reason) {
    case "rate_limited":
      return "You're sending messages too fast.";
    case "slow_mode": {
      const seconds = Math.max(1, Math.ceil((retryAfterMs ?? 1000) / 1000));
      return `Slow mode is on. Try again in ${seconds} s.`;
    }
    case "too_long":
      return "That message is too long.";
    case "duplicate":
      return "You just sent that.";
    case "empty":
      return "";
  }
}
