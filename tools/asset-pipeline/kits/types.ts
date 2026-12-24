import type { PaletteName } from "../../../apps/client/src/game/scenes/palette";

// A recipe says how one game model is put together from kit pieces (Spec 43). Tuning a model is a
// number change here; the converter does the rest.

export type Vec3 = readonly [number, number, number];

/** Source color (a material name, or a colormap family such as `townWood`) to a palette swatch. */
export type ColorMap = Readonly<Record<string, PaletteName>>;

export interface PiecePart {
  /** Path under `assets-src/kits/`, for example `furniture/bench.glb`. */
  piece: string;
  /** The box the piece is stretched to, after `tiltX` and before `rotY`. */
  size: Vec3;
  /** Where the center of the bottom of that box goes. */
  at: Vec3;
  rotY?: number;
  /** Turn about X before sizing: +90 degrees stands a flat panel up, its top facing +z. */
  tiltX?: number;
  colors: ColorMap;
}

/** A plain box, for what the kits have no piece for (holders, board cores). */
export interface BoxPart {
  box: Vec3;
  /** Center of the bottom face. */
  at: Vec3;
  rotY?: number;
  color: PaletteName;
}

/** A triangle of wall (width along x, peak in the middle): no kit piece has this shape. */
export interface GablePart {
  gable: Vec3;
  /** Center of the bottom face. */
  at: Vec3;
  rotY?: number;
  color: PaletteName;
}

export type Part = PiecePart | BoxPart | GablePart;

export interface Recipe {
  /** Path under `assets-src/export/`, for example `prop/prop-pew.glb`. */
  output: string;
  /** Each entry becomes one node with one mesh of that name. */
  meshes: { name: string; parts: Part[] }[];
  /** Triangles lying wholly above this height get another color (dark backrests). */
  trim?: { above: number; color: PaletteName };
  /** Empty nodes that carry meaning (`seat_surface`). */
  empties?: { name: string; at: Vec3 }[];
}
