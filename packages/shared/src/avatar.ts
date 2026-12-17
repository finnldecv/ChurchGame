import { z } from "zod";

/**
 * Avatar definitions: game data, shared by the server (validation) and the client (drawing).
 * Only ids travel over the network; the numbers and colors below are looked up on each side.
 * Presets are placeholder shapes (Phase 5 brings the real models).
 */

export interface BodyPreset {
  id: string;
  label: string;
  /** Scale of the drawn capsule's height, around the feet. The collider never changes. */
  heightScale: number;
  /** Scale of the drawn capsule's width and depth. */
  widthScale: number;
}

export const BODY_PRESETS = [
  { id: "child", label: "Child", heightScale: 0.75, widthScale: 0.85 },
  { id: "man", label: "Man", heightScale: 1.0, widthScale: 1.05 },
  { id: "woman", label: "Woman", heightScale: 0.95, widthScale: 0.9 },
] as const satisfies readonly BodyPreset[];

export interface OutfitColor {
  id: string;
  label: string;
  /** `#RRGGBB`. Used by the 3D scene and the swatches only. */
  hex: string;
}

export const OUTFIT_COLORS = [
  { id: "terracotta", label: "Terracotta", hex: "#C0705A" },
  { id: "gold", label: "Gold", hex: "#D9A441" },
  { id: "olive", label: "Olive", hex: "#8A9A5B" },
  { id: "forest", label: "Forest", hex: "#4E7A5A" },
  { id: "sky", label: "Sky", hex: "#6FA3CF" },
  { id: "indigo", label: "Indigo", hex: "#4A5E9A" },
  { id: "plum", label: "Plum", hex: "#7D5A8C" },
  { id: "ivory", label: "Ivory", hex: "#EDE3CF" },
] as const satisfies readonly OutfitColor[];

export type BodyPresetId = (typeof BODY_PRESETS)[number]["id"];
export type OutfitColorId = (typeof OUTFIT_COLORS)[number]["id"];

export const BODY_PRESET_IDS = BODY_PRESETS.map((preset) => preset.id) as [
  BodyPresetId,
  ...BodyPresetId[],
];
export const OUTFIT_COLOR_IDS = OUTFIT_COLORS.map((color) => color.id) as [
  OutfitColorId,
  ...OutfitColorId[],
];

export const bodyPresetIdSchema = z.enum(BODY_PRESET_IDS);
export const outfitColorIdSchema = z.enum(OUTFIT_COLOR_IDS);

/** What a client sends to say how it looks. Unknown extra properties are dropped. */
export const avatarSchema = z.object({
  bodyPreset: bodyPresetIdSchema,
  outfitColor: outfitColorIdSchema,
});

export type Avatar = z.infer<typeof avatarSchema>;

/** Used when a client sends no avatar (an older client, a script) and for the first visit. */
export const DEFAULT_AVATAR: Avatar = { bodyPreset: "man", outfitColor: "gold" };

const DEFAULT_PRESET: BodyPreset = BODY_PRESETS.find((p) => p.id === DEFAULT_AVATAR.bodyPreset)!;
const DEFAULT_COLOR: OutfitColor = OUTFIT_COLORS.find((c) => c.id === DEFAULT_AVATAR.outfitColor)!;

/** The preset with this id, or the default one for an unknown id (a newer server). */
export function bodyPresetFor(id: unknown): BodyPreset {
  return BODY_PRESETS.find((preset) => preset.id === id) ?? DEFAULT_PRESET;
}

/** The outfit color with this id, or the default one for an unknown id. */
export function outfitColorFor(id: unknown): OutfitColor {
  return OUTFIT_COLORS.find((color) => color.id === id) ?? DEFAULT_COLOR;
}

export function isBodyPresetId(value: unknown): value is BodyPresetId {
  return bodyPresetIdSchema.safeParse(value).success;
}

export function isOutfitColorId(value: unknown): value is OutfitColorId {
  return outfitColorIdSchema.safeParse(value).success;
}
