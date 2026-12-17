import {
  BODY_PRESETS,
  DEFAULT_AVATAR,
  OUTFIT_COLORS,
  PLAYER_HEIGHT,
  PLAYER_RADIUS,
  outfitColorFor,
} from "@church/shared";

// The placeholder avatar's look, shared by the local and the remote avatars and the preview.
// Outfit colors and body shapes are game data in `@church/shared`; only the skin and nose
// colors (the same for everyone) live here.
export const AVATAR_SKIN_COLOR = "#e8c9a0";
export const AVATAR_NOSE_COLOR = "#c0392b";
export const NOSE_SIZE = PLAYER_RADIUS * 0.5;

/** How much the drawn capsule is stretched. The physics capsule never changes. */
export interface AvatarScale {
  width: number;
  height: number;
}

// Looked up every frame for every remote avatar, so the tables are built once and reads allocate
// nothing. Unknown ids (a newer server) read as the default look.
const SCALES = new Map<string, AvatarScale>(
  BODY_PRESETS.map((preset) => [
    preset.id,
    Object.freeze({ width: preset.widthScale, height: preset.heightScale }),
  ]),
);
const DEFAULT_SCALE = SCALES.get(DEFAULT_AVATAR.bodyPreset)!;
const COLOR_INDEX = new Map<string, number>(OUTFIT_COLORS.map((color, index) => [color.id, index]));
const DEFAULT_COLOR_INDEX = COLOR_INDEX.get(DEFAULT_AVATAR.outfitColor)!;

/** The drawn scale for a body preset id; the default look for an unknown id. */
export function scaleFor(presetId: string): AvatarScale {
  return SCALES.get(presetId) ?? DEFAULT_SCALE;
}

/** The `#RRGGBB` for an outfit color id; the default color for an unknown id. */
export function colorFor(colorId: string): string {
  return outfitColorFor(colorId).hex;
}

/** The position of an outfit color in `OUTFIT_COLORS` (the default color's for an unknown id). */
export function colorIndexFor(colorId: string): number {
  return COLOR_INDEX.get(colorId) ?? DEFAULT_COLOR_INDEX;
}

/**
 * How far the scaled body's center sits below the unscaled body center, so the feet stay where
 * the physics capsule's feet are. Add it to the body's local y. Zero at height scale 1.
 */
export function feetOffsetY(heightScale: number): number {
  return -(PLAYER_HEIGHT / 2) * (1 - heightScale);
}
