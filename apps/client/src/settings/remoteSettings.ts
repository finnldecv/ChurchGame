import type { GraphicsPreset } from "./graphicsPresets";

// Client-only display tuning for other players (Spec 13). Nothing here is read by the server
// (invariant 4 n/a). The interpolation delay itself is shared: `INTERPOLATION_DELAY_MS`.

/** Two consecutive snapshots further apart than this (m) are a teleport: snap, do not slide. */
export const TELEPORT_DISTANCE = 5;
/** Snapshots kept per remote player. At 12 Hz this is a bit under one second of history. */
export const SNAPSHOT_BUFFER_LENGTH = 10;

/** Name tags hide beyond this distance from the camera, in meters. */
export const NAME_TAG_MAX_DISTANCE = 20;
/** At most this many name tags exist in the DOM at once: the nearest ones. */
export const NAME_TAG_MAX_COUNT = 12;
/** How often the nearest tags are re-chosen, in ms. Not every frame. */
export const NAME_TAG_SELECT_INTERVAL_MS = 250;
/** Gap between the top of the head and the tag, in meters. */
export const NAME_TAG_HEAD_MARGIN = 0.35;

// Rigged avatars (Spec 31). A rigged avatar is a skinned mesh (about one draw call, plus one in the
// shadow pass) and cannot be instanced, so only the nearest few are drawn as rigs.

/** How many remote avatars are drawn as full rigs, per graphics preset (initial values, Spec 37 tunes them). */
export const RIGGED_AVATAR_COUNT: Record<GraphicsPreset, number> = {
  "super-light": 6,
  balanced: 12,
  beautiful: 16,
};
/** How often the nearest rigs are re-chosen, in ms. Not every frame. */
export const RIGGED_SELECT_INTERVAL_MS = 250;
/** A rig keeps its place until another avatar is this much (m) closer, so two avatars at the same distance never flip. */
export const RIGGED_HYSTERESIS = 1;
/** Rigs further than this (m) from the camera update their animation at `RIGGED_FAR_UPDATE_HZ`. */
export const RIGGED_FAR_DISTANCE = 15;
export const RIGGED_FAR_UPDATE_HZ = 15;
