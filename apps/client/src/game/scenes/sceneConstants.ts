// Scene visuals are game data, not UI tokens. 1 unit = 1 meter.

export const SUN_DIRECTION = [40, 60, 25] as const;
export const SUN_INTENSITY = 2.2;
export const SUN_COLOR = "#fff3dc";

export const HEMISPHERE_SKY_COLOR = "#cfe6ff";
export const HEMISPHERE_GROUND_COLOR = "#6b8f4e";
export const HEMISPHERE_INTENSITY = 0.9;

export const GROUND_SIZE = 200;
export const GROUND_COLOR = "#6f9a52";

// Shadow camera covers the ground area around the origin.
export const SHADOW_CAMERA_EXTENT = GROUND_SIZE / 2;
export const SHADOW_CAMERA_NEAR = 1;
export const SHADOW_CAMERA_FAR = 200;

// Fixed Balanced-like values. Spec 08 replaces these with preset values.
export const SHADOW_MAP_SIZE = 2048;
export const MAX_PIXEL_RATIO = 1.5;
