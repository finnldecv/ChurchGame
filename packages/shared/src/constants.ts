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
/** Guest token requests allowed per IP per minute. */
export const GUEST_TOKEN_REQUESTS_PER_MINUTE = 10;
/** Upper bound on a token string, so join options stay small. */
export const GUEST_TOKEN_MAX_LENGTH = 512;

// Presence and reconnect (Spec 14).

/**
 * How long the server keeps a dropped player (network loss, not a normal leave) in the room so
 * the same client can come back to the same place. Trade-off: a longer window survives worse
 * networks but leaves a frozen "ghost" avatar for others when a tab is killed abruptly.
 */
export const RECONNECT_GRACE_SECONDS = 20;
