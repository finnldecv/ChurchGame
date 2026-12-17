// Client-only camera tuning. Not shared with the server.

const DEG = Math.PI / 180;

export const CAMERA_MIN_DISTANCE = 2;
export const CAMERA_MAX_DISTANCE = 10;
export const CAMERA_DEFAULT_DISTANCE = 5;

/** Pitch is the camera angle above the horizon, in radians. */
export const CAMERA_MIN_PITCH = 10 * DEG;
export const CAMERA_MAX_PITCH = 70 * DEG;
export const CAMERA_DEFAULT_PITCH = 30 * DEG;

/** Radians of rotation per pixel of drag. */
export const CAMERA_ORBIT_SENSITIVITY = 0.005;
/** Meters of target distance per wheel delta unit (a notch is about 100). */
export const CAMERA_ZOOM_SPEED = 0.01;

/** Height of the point the camera looks at, above the capsule center. */
export const CAMERA_FOCUS_HEIGHT = 0.4;

/** Exponential damping rates (1/s). Higher is snappier. */
export const CAMERA_FOLLOW_SMOOTHING = 25;
export const CAMERA_ZOOM_SMOOTHING = 10;
export const CAMERA_RECOVER_SMOOTHING = 4;

/** Distance kept between the camera and a wall it is pulled in from. */
export const CAMERA_COLLISION_OFFSET = 0.3;
/** The camera is never pulled closer to the player than this. */
export const CAMERA_COLLISION_MIN_DISTANCE = 0.6;

/** Pointer travel in pixels above which a press is a drag, not a click. */
export const DRAG_THRESHOLD_PX = 5;
