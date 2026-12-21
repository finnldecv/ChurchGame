import { LIGHT_COLORS, MOVE_MARKER_COLOR, WALL_COLORS } from "./palette";

// Scene visuals are game data, not UI tokens. 1 unit = 1 meter. Every color comes from
// `palette.ts` (Spec 29); this file keeps only sizes and light levels.

export const SUN_DIRECTION = [40, 60, 25] as const;
export const SUN_INTENSITY = 2.2;
export const SUN_COLOR = LIGHT_COLORS.sun;

export const HEMISPHERE_SKY_COLOR = LIGHT_COLORS.hemisphereSky;
export const HEMISPHERE_GROUND_COLOR = LIGHT_COLORS.hemisphereGround;
export const HEMISPHERE_INTENSITY = 0.9;

export const GROUND_SIZE = 200;
export const GROUND_COLOR = LIGHT_COLORS.ground;

// Shadow camera covers the ground area around the origin.
export const SHADOW_CAMERA_EXTENT = GROUND_SIZE / 2;
export const SHADOW_CAMERA_NEAR = 1;
export const SHADOW_CAMERA_FAR = 200;

// Fog blends the draw-distance cutoff into the sky horizon.
export const FOG_COLOR = LIGHT_COLORS.fog;

// Grey-box church. Walls are centered on the area edges.
export const WALL_HEIGHT = 4;
export const LOW_WALL_HEIGHT = 1.2;
export const WALL_THICKNESS = 0.4;
export const DOOR_WIDTH = 3;
export const FLOOR_THICKNESS = 0.04;

export const WALL_COLOR = WALL_COLORS.high;
export const LOW_WALL_COLOR = WALL_COLORS.low;

/** The candle flame is pushed above 1 and drawn untoned, so the bloom pass (Beautiful) picks it up. */
export const CANDLE_FLAME_BRIGHTNESS = 1.8;

// Physics
export const GRAVITY = [0, -9.81, 0] as const;
export const GROUND_COLLIDER_THICKNESS = 1;
export const BOUNDARY_WALL_THICKNESS = 1;

// Click-to-move marker (flat ring on the ground)
export { MOVE_MARKER_COLOR };
export const MOVE_MARKER_INNER_RADIUS = 0.28;
export const MOVE_MARKER_OUTER_RADIUS = 0.42;
export const MOVE_MARKER_HEIGHT = 0.06;
export const MOVE_MARKER_PULSE_SPEED = 4;
export const MOVE_MARKER_PULSE_AMOUNT = 0.12;
