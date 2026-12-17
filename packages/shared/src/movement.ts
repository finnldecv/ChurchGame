// Player movement and capsule constants. The server reuses them in Phase 2 to
// reject impossible speeds, so the client must never redefine them.

/** Walking speed in m/s. Tunable. */
export const WALK_SPEED = 3;
/** Running speed in m/s. Tunable. */
export const RUN_SPEED = 6;

/** Total capsule height in meters (chibi proportions). */
export const PLAYER_HEIGHT = 1.4;
/** Capsule radius in meters. */
export const PLAYER_RADIUS = 0.3;

export const PLAYER_ANIMATIONS = ["idle", "walk", "run"] as const;

export type AnimationName = (typeof PLAYER_ANIMATIONS)[number];
