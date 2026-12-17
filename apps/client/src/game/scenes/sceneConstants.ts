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

// Grey-box church. Walls are centered on the area edges.
export const WALL_HEIGHT = 4;
export const LOW_WALL_HEIGHT = 1.2;
export const WALL_THICKNESS = 0.4;
export const DOOR_WIDTH = 3;
export const FLOOR_THICKNESS = 0.04;

export const AREA_TINTS = {
  courtyard: "#c9bfa8",
  nave: "#b8a7c9",
  chapel: "#d9b8a0",
  garden: "#8fbf7a",
} as const;
export const WALL_COLOR = "#e6e1d8";
export const LOW_WALL_COLOR = "#b9b3a7";

// Physics
export const GRAVITY = [0, -9.81, 0] as const;
export const GROUND_COLLIDER_THICKNESS = 1;
export const BOUNDARY_WALL_THICKNESS = 1;

// Click-to-move marker (flat ring on the ground)
export const MOVE_MARKER_COLOR = "#f2c14e";
export const MOVE_MARKER_INNER_RADIUS = 0.28;
export const MOVE_MARKER_OUTER_RADIUS = 0.42;
export const MOVE_MARKER_HEIGHT = 0.06;
export const MOVE_MARKER_PULSE_SPEED = 4;
export const MOVE_MARKER_PULSE_AMOUNT = 0.12;
