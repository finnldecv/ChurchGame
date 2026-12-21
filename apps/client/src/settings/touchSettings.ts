// Client-only touch tuning (Spec 35). Initial values, tuned on real phones.

/** The floating joystick base, in CSS pixels. */
export const JOYSTICK_BASE_PX = 120;
/** The knob. At least 44 px so it is a valid touch target. */
export const JOYSTICK_KNOB_PX = 56;
/** Deflection (0 to 1) below which the joystick reads as released. */
export const JOYSTICK_DEAD_ZONE = 0.1;
/** Deflection from which the avatar runs; below it, it walks. */
export const JOYSTICK_RUN_THRESHOLD = 0.85;
/** The joystick starts only in this left part of the screen (a fraction of its width). */
export const JOYSTICK_ZONE_FRACTION = 0.5;

/** Radians of rotation per pixel of one-finger drag. Same as the mouse. */
export const TOUCH_ORBIT_SENSITIVITY = 0.005;
/** Meters of camera distance per pixel the two fingers move apart or together. */
export const PINCH_ZOOM_SPEED = 0.02;

/** A touch counts as a tap when it moves less than this many pixels... */
export const TAP_MAX_MOVE_PX = 10;
/** ...and lasts less than this many milliseconds. */
export const TAP_MAX_MS = 300;
