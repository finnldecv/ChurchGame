// The one place where the world's colors live (Spec 29, `context/art-style-guide.md` section 2).
// Client only: the server never needs scene colors. Three.js cannot read CSS variables, so the
// swatches that match a UI token repeat its value and the contrast/palette tests keep them honest.
// Colors are module constants: never build one inside `useFrame`.

/** Named swatches. Every value is unique; roles below point at swatches, never at literals. */
export const PALETTE = {
  // Stone, plaster and wood
  stoneWarmWhite: "#ECE6DA",
  stoneLow: "#BDB3A0",
  stonePath: "#CBBFA6",
  stoneAltar: "#9A9388",
  plasterCream: "#F2EAD3",
  woodWarm: "#A67C52",
  woodDark: "#7A5A3C",
  woodBoardBack: "#6B5E52",
  // Metals and glass
  gold: "#D9A441",
  goldPale: "#E2CB82",
  goldMarker: "#F2C14E",
  glassBlue: "#5B84B1",
  glassBluePale: "#9DBAD8",
  roseDust: "#D9B0A2",
  // Greenery
  leafGreen: "#6B8F4E",
  grassGreen: "#7FA95F",
  grassLight: "#8FBF7A",
  // Light and sky
  sky: "#D4E4F0",
  sunWarm: "#FFF1D6",
  candleBody: "#F2EAD8",
  candleFlame: "#FFC86B",
  candleGlow: "#FFB347",
  // Evening (Spec 36): the same world, warmer sun and a deeper sky
  duskSun: "#FFB070",
  duskSky: "#7C84B0",
  duskFog: "#9A92AE",
  duskGround: "#4E5C48",
  shaftGold: "#FFE3A8",
  // Floors
  floorNave: "#D9C7A5",
  floorChapel: "#D8B99A",
} as const;

export type PaletteName = keyof typeof PALETTE;

/** Sun, hemisphere light, fog and ground: the daylight mood. */
export const LIGHT_COLORS = {
  sun: PALETTE.sunWarm,
  hemisphereSky: PALETTE.sky,
  hemisphereGround: PALETTE.leafGreen,
  fog: PALETTE.sky,
  ground: PALETTE.grassGreen,
} as const;

/** The evening mood (Spec 36). Sky and fog are deeper, the sun low and orange. */
export const EVENING_LIGHT_COLORS = {
  sun: PALETTE.duskSun,
  hemisphereSky: PALETTE.duskSky,
  hemisphereGround: PALETTE.duskGround,
  fog: PALETTE.duskFog,
} as const;

/** Light shafts and the dust that drifts in them (Spec 36). */
export const SHAFT_COLORS = {
  shaft: PALETTE.shaftGold,
  dust: PALETTE.sunWarm,
} as const;

/** Floor tint of each area (the grey-box floors). */
export const AREA_TINTS = {
  courtyard: PALETTE.stonePath,
  nave: PALETTE.floorNave,
  chapel: PALETTE.floorChapel,
  garden: PALETTE.grassLight,
} as const;

export const WALL_COLORS = {
  high: PALETTE.stoneWarmWhite,
  low: PALETTE.stoneLow,
} as const;

/** The pitched roofs and their gable ends (Spec 47). */
export const ROOF_COLORS = {
  slope: PALETTE.woodWarm,
  gable: PALETTE.stoneWarmWhite,
} as const;

/** Furniture grey-box colors (Spec 22). The front face of a board differs from its back. */
export const FURNITURE_COLORS = {
  wood: PALETTE.woodWarm,
  woodDark: PALETTE.woodDark,
  stand: PALETTE.stoneAltar,
  slotHolder: PALETTE.goldPale,
  boardBack: PALETTE.woodBoardBack,
  prayerFront: PALETTE.roseDust,
  welcomeFront: PALETTE.glassBluePale,
  /** Draws white so each instance's own color shows unchanged. */
  instanceBase: "#FFFFFF",
} as const;

/** Grey-box stand-ins for the decor (Spec 30), drawn when a decor model is not there. */
export const DECOR_COLORS = {
  fountain: PALETTE.stoneLow,
  tree: PALETTE.leafGreen,
  lantern: PALETTE.goldPale,
  planter: PALETTE.woodDark,
  "flower-bed": PALETTE.roseDust,
  altar: PALETTE.stoneAltar,
} as const;

/** Candle visuals (Spec 25). The flame is the `--accent-candle` token. */
export const CANDLE_COLORS = {
  body: PALETTE.candleBody,
  flame: PALETTE.candleFlame,
  glow: PALETTE.candleGlow,
} as const;

/** Click-to-move marker (flat ring on the ground). */
export const MOVE_MARKER_COLOR = PALETTE.goldMarker;

/** The bright, soft stage light of the avatar creator preview (Spec 20). */
export const PREVIEW_LIGHT_COLOR = PALETTE.sunWarm;

const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/;

export function isHexColor(value: string): boolean {
  return HEX_COLOR.test(value);
}

/** `#RRGGBB` to 0-255 channels. Throws on anything else. */
export function hexToRgb(hex: string): readonly [number, number, number] {
  if (!isHexColor(hex)) throw new Error(`Not a #RRGGBB color: ${hex}`);
  return [
    Number.parseInt(hex.slice(1, 3), 16),
    Number.parseInt(hex.slice(3, 5), 16),
    Number.parseInt(hex.slice(5, 7), 16),
  ];
}

function linear(channel: number): number {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** WCAG 2.x relative luminance of an sRGB color (0 black, 1 white). */
export function relativeLuminance(rgb: readonly [number, number, number]): number {
  return 0.2126 * linear(rgb[0]) + 0.7152 * linear(rgb[1]) + 0.0722 * linear(rgb[2]);
}

/** WCAG contrast ratio of two opaque colors, 1 to 21. */
export function contrastRatio(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Alpha-blends `fg` (with `alpha`, 0-1) over an opaque `bg`. */
export function blend(
  fg: readonly [number, number, number],
  alpha: number,
  bg: readonly [number, number, number],
): readonly [number, number, number] {
  return [
    Math.round(fg[0] * alpha + bg[0] * (1 - alpha)),
    Math.round(fg[1] * alpha + bg[1] * (1 - alpha)),
    Math.round(fg[2] * alpha + bg[2] * (1 - alpha)),
  ];
}
