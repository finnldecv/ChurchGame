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
/** `move` messages a client may send per second before the server drops them. */
export const MOVE_MESSAGES_PER_SECOND_LIMIT = 30;
