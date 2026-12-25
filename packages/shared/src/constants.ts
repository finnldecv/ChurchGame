import { RUN_SPEED } from "./movement";

export const ROOM_NAME = "church";
export const MAX_PLAYERS_PER_ROOM = 50;
export const DEFAULT_SERVER_PORT = 2567;
export const HEALTH_PATH = "/health";

// Networking. Tunable; the server and client both read these (invariant 4).

/** How often the client sends `move`, in messages per second. Plan range 10-15 Hz. */
export const MOVE_SEND_HZ = 12;
/** Remote players are rendered this far in the past, in ms (about two patches at 20 Hz). */
export const INTERPOLATION_DELAY_MS = 100;
/** Server speed limit in m/s: 1.5 x RUN_SPEED, to absorb lag spikes and jitter. */
export const MAX_SPEED_TOLERANCE = 1.5 * RUN_SPEED;
/** Highest feet height the server accepts, in m above `SPAWN_POINT.y`. Covers stairs and slopes. */
export const MAX_PLAYER_Y = 5;
/** Lowest feet height the server accepts, in m below `SPAWN_POINT.y`. */
export const MIN_PLAYER_Y = -1;
/** The server measures time between `move` messages and clamps it to this range, in seconds. */
export const MOVE_MIN_ELAPSED_SECONDS = 0.05;
export const MOVE_MAX_ELAPSED_SECONDS = 1;
/** `move` messages a client may send per second before the server drops them. */
export const MOVE_MESSAGES_PER_SECOND_LIMIT = 30;

// Guest identity (Spec 10).

/** The server accepts guest tokens up to this many days old. */
export const GUEST_TOKEN_MAX_AGE_DAYS = 180;
/** localStorage key that holds the guest token. */
export const GUEST_TOKEN_STORAGE_KEY = "church.guestToken";

/** localStorage key that holds the last display name. */
export const DISPLAY_NAME_STORAGE_KEY = "church.displayName";

/** localStorage key that holds the last avatar choice (Spec 21). */
export const AVATAR_STORAGE_KEY = "church.avatar";
/** Guest token requests allowed per IP per minute. */
export const GUEST_TOKEN_REQUESTS_PER_MINUTE = 10;
/** Upper bound on a token string, so join options stay small. */
export const GUEST_TOKEN_MAX_LENGTH = 512;

// Accounts (Spec 49).
/** Longest token accepted on join and in the bearer header: a session token is longer than 512. */
export const AUTH_TOKEN_MAX_LENGTH = 4096;
export const ACCOUNT_LINKS_PER_MINUTE_PER_IP = 10;

/** `GET /api/profile` reads per minute from one IP (Spec 50). */
export const PROFILE_READS_PER_MINUTE_PER_IP = 60;

// Presence and reconnect (Spec 14).

/**
 * How long the server keeps a dropped player (network loss, not a normal leave) in the room so
 * the same client can come back to the same place. Trade-off: a longer window survives worse
 * networks but leaves a frozen "ghost" avatar for others when a tab is killed abruptly.
 */
export const RECONNECT_GRACE_SECONDS = 20;

// Moderation (Spec 15).

/**
 * Longest chat message, in characters (code points, after clean-up). Long enough for a sentence
 * or two; short enough that a speech bubble stays readable. The client uses it for `maxLength`.
 */
export const CHAT_MAX_LENGTH = 200;
/** Chat messages a player may send per second, long run. One every two seconds. */
export const CHAT_RATE_LIMIT_PER_SECOND = 0.5;
/** Chat messages a player may send at once before the limit bites. Allows a short back-and-forth. */
export const CHAT_RATE_LIMIT_BURST = 5;
/** The same text twice in a row inside this window is a duplicate, in ms. Cheap flood defence. */
export const DUPLICATE_WINDOW_MS = 5000;
/** Highest slow mode gap the server accepts in config, in seconds. */
export const CHAT_SLOW_MODE_MAX_SECONDS = 60;

// Chat delivery (Spec 16).

/** The server answers a client's rejected chat messages at most once per this many ms. */
export const CHAT_REJECTION_REPLY_INTERVAL_MS = 1000;

// Mute and block (Spec 17).

/** Most entries a block list holds, on the device and on the server. */
export const BLOCK_LIST_MAX = 100;
/** localStorage key that holds the block list. */
export const BLOCK_LIST_STORAGE_KEY = "church.blockList";
/** `blockList` messages allowed per second per client (sustained), and the burst. */
export const BLOCK_LIST_MESSAGES_PER_SECOND = 1;
export const BLOCK_LIST_MESSAGES_BURST = 5;

// Reports (Spec 18).

/** Delivered chat messages the room remembers, for report excerpts. In memory only. */
export const CHAT_HISTORY_SIZE = 50;
/** Most chat messages stored with a report. Any sender, newest ones. */
export const REPORT_EXCERPT_MESSAGES = 10;
/** A message older than this is not part of an excerpt, in seconds. */
export const REPORT_EXCERPT_WINDOW_SECONDS = 300;
/** One reporter may file this many reports per window (the window is also the burst). */
export const REPORT_LIMIT_COUNT = 3;
export const REPORT_LIMIT_WINDOW_SECONDS = 600;
/** The same reporter reporting the same player again inside this window is a duplicate. */
export const REPORT_DUPLICATE_WINDOW_SECONDS = 600;

// Interactions (Spec 22).

/**
 * Extra range, in m, the server adds to an interactable's `reach` when it re-checks distance from
 * the player's last accepted position. Client positions lag by up to about 80 ms at 9 m/s, and the
 * client check only decides what to offer.
 */
export const INTERACT_SERVER_SLACK = 1.0;

// Emotes (Spec 19).

/** A held emote ends when an accepted move is at least this far (m) from where it started. */
export const EMOTE_CANCEL_DISTANCE = 0.3;
/** `emote` messages allowed per second per client (sustained), and the burst. */
export const EMOTE_RATE_LIMIT_PER_SECOND = 2;
export const EMOTE_RATE_LIMIT_BURST = 3;

// Sit (Spec 23).

/** The server seats a player only when the chosen seat is within this planar distance (m) of their last accepted position. */
export const SEAT_REACH = 2.0;
/** A seated player's accepted `move` this far (m) from the seat, or not idle, frees the seat. */
export const SEAT_RELEASE_DISTANCE = 0.6;
/** Where `stand` puts the player: this far (m) in front of the seat. */
export const SEAT_EXIT_DISTANCE = 1.0;
/** `sit` and `stand` share one limiter per client: messages per second (sustained), and the burst. */
export const SIT_RATE_LIMIT_PER_SECOND = 2;
export const SIT_RATE_LIMIT_BURST = 3;

// Audio (Spec 28).

/** localStorage key that holds the volume settings. */
export const AUDIO_STORAGE_KEY = "church.audio";
/** Distance in m beyond which a lit candle is silent. The crackle fades from 1 to 0 over it. */
export const CANDLE_CRACKLE_RADIUS = 8;

/** Friends (Spec 53). */
export const FRIENDS_MAX = 100;
/** Requests one player may have waiting for an answer. */
export const FRIEND_PENDING_SENT_MAX = 20;
export const FRIEND_REQUEST_LIMIT_COUNT = 3;
export const FRIEND_REQUEST_LIMIT_WINDOW_SECONDS = 600;
export const FRIEND_READS_PER_MINUTE_PER_IP = 60;
export const FRIEND_WRITES_PER_MINUTE_PER_IP = 30;
