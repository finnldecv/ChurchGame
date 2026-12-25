import { API_ERROR_CODE, type ApiErrorCode } from "@church/shared";
import { ApiError } from "../../net/api";

/** One fixed friendly line per error code. No server text is ever shown to the player. */
export const PRAYER_ERROR_MESSAGES: Record<ApiErrorCode, string> = {
  [API_ERROR_CODE.rateLimited]:
    "You're posting too often. Please slow down and try again in a little while.",
  [API_ERROR_CODE.notFound]: "That prayer request isn't there any more.",
  [API_ERROR_CODE.unauthorized]: "We couldn't confirm who you are. Please reload the page.",
  [API_ERROR_CODE.validationError]:
    "That request couldn't be sent. Please check the text and try again.",
  [API_ERROR_CODE.ownRequest]: "You can't pray for your own request here.",
  [API_ERROR_CODE.unavailable]:
    "The prayer wall isn't available right now. Please try again later.",
  [API_ERROR_CODE.forbidden]: "This account can't post right now.",
};

export const PRAYER_NETWORK_MESSAGE =
  "We couldn't reach the server. Check your connection and try again.";
export const PRAYER_GENERIC_MESSAGE = "Something went wrong. Please try again.";

export const PRAYER_LOADING_TEXT = "Loading prayer requests…";
export const PRAYER_EMPTY_TEXT = "No prayer requests yet. Be the first to share one.";
export const PRAYER_NAME_NOTE = "Your request is shown without your name.";
export const PRAYER_WAITING_TEXT = "Waiting for review";
export const PRAYER_YOURS_TEXT = "Yours";

/** The counter under the compose box shows from this many characters. */
export const PRAYER_COUNTER_FROM = 250;

function isApiErrorCode(code: string): code is ApiErrorCode {
  return code in PRAYER_ERROR_MESSAGES;
}

/** The line for any failure of a prayer wall call: an API error, a network failure, or anything else. */
export function prayerErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (isApiErrorCode(error.code)) return PRAYER_ERROR_MESSAGES[error.code];
    return PRAYER_GENERIC_MESSAGE;
  }
  // `fetch` rejects with a TypeError when the network is down or the server is unreachable.
  if (error instanceof TypeError) return PRAYER_NETWORK_MESSAGE;
  return PRAYER_GENERIC_MESSAGE;
}

/** "1 prayed", "5 prayed". The label stays the same for any count. */
export function prayedLabel(count: number): string {
  return `${count} prayed`;
}

/** "Just now", "5 minutes ago", "3 hours ago", "2 days ago" for an ISO time. */
export function ageLabel(createdAt: string, now: number = Date.now()): string {
  const then = Date.parse(createdAt);
  if (Number.isNaN(then)) return "";
  const minutes = Math.floor(Math.max(0, now - then) / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} ${minutes === 1 ? "minute" : "minutes"} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
  const days = Math.floor(hours / 24);
  return `${days} ${days === 1 ? "day" : "days"} ago`;
}
