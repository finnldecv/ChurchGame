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
