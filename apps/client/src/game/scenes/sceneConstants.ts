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

// Fog blends the draw-distance cutoff into the sky horizon.
export const FOG_COLOR = HEMISPHERE_SKY_COLOR;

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

// Furniture grey-box colors (Spec 22). The front face of a board differs from its back.
export const FURNITURE_COLORS = {
  wood: "#a5815c",
  woodDark: "#7d6248",
  stand: "#8c8c96",
  slotHolder: "#d6c27a",
  boardBack: "#6e6e6e",
  prayerFront: "#e3b8d0",
  welcomeFront: "#8fc1e8",
} as const;

// Candle visuals (Spec 25). The flame color is the `--accent-candle` token (ui-context.md); three.js
// materials cannot read CSS variables, so the value is repeated here.
export const CANDLE_COLORS = {
  body: "#f2ead8",
  flame: "#ffc86b",
  glow: "#ffb347",
} as const;
/** The flame color is pushed above 1 and drawn untoned, so the bloom pass (Beautiful) picks it up. */
export const CANDLE_FLAME_BRIGHTNESS = 1.8;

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
