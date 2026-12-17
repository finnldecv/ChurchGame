// Client-only chat display tuning (Spec 16). Nothing here is read by the server (invariant 4
// n/a). The message limits (`CHAT_MAX_LENGTH`, rate) are shared and live in `@church/shared`.

/** Messages kept in the log. Older ones are dropped. */
export const CHAT_LOG_MAX_MESSAGES = 100;
/** A rejection notice ("slow down") stays this long, in ms, unless a newer one replaces it. */
export const CHAT_NOTICE_DURATION_MS = 5000;
/** The counter under the input appears from this many characters. */
export const CHAT_COUNTER_FROM = 150;
/** The panel starts open at this viewport width (px) and above; below it starts collapsed. */
export const CHAT_PANEL_OPEN_MIN_WIDTH = 640;
/** The unread badge shows this many, then "9+". */
export const CHAT_UNREAD_BADGE_MAX = 9;

/** A bubble is cut to this many characters (code points) with an ellipsis. Full text is in the log. */
export const BUBBLE_MAX_CHARS = 80;
/** How long a speech bubble stays, in ms, before it fades. */
export const BUBBLE_DURATION_MS = 6000;
/** The fade in and out, in ms. */
export const BUBBLE_FADE_MS = 250;
/**
 * Pixels between the anchor point (above the head, where a name tag is centered) and the bottom
 * of a bubble. A pixel gap, not meters, so the bubble clears the name tag at every distance.
 * Bubbles share `NAME_TAG_MAX_COUNT` and `NAME_TAG_MAX_DISTANCE` (remoteSettings.ts): at most 12
 * remote bubbles plus the local one (13 DOM elements) on every graphics preset.
 */
export const BUBBLE_TAG_GAP_PX = 22;
