import { assetNameSchema, type AssetClass, type AssetGroup } from "@church/shared";
import { CLASS_LIMITS, INITIAL_ASSET_NAMES, isAssetClass, type ClassLimits } from "./classes";

// What the build does with one source file. Pure: the class and the name come from the path
// `<class>/<name>.glb`, everything else from the class table.

export class PlanError extends Error {}

export interface AssetPlan {
  /** The manifest name, kebab-case, prefixed by its class (`area-nave`). */
  name: string;
  assetClass: AssetClass;
  group: AssetGroup;
  limits: ClassLimits;
}

/** `relativePath` is relative to `assets-src/export/`, with forward slashes. */
export function planAsset(relativePath: string): AssetPlan {
  const parts = relativePath.split("/");
  if (parts.length !== 2) {
    throw new PlanError(
      `${relativePath}: expected <class>/<name>.glb directly under assets-src/export/`,
    );
  }
  const [folder, file] = parts as [string, string];
  if (!isAssetClass(folder)) {
    throw new PlanError(
      `${relativePath}: unknown asset class folder "${folder}" (area, prop, decor, avatar, fx)`,
    );
  }
  if (!file.endsWith(".glb")) throw new PlanError(`${relativePath}: only .glb files are read`);
  const name = file.slice(0, -".glb".length);
  if (!assetNameSchema.safeParse(name).success) {
    throw new PlanError(`${relativePath}: the name must be kebab-case (lowercase, digits, dashes)`);
  }
  if (!name.startsWith(`${folder}-`)) {
    throw new PlanError(`${relativePath}: a ${folder} file must be named ${folder}-<something>`);
  }
  return {
    name,
    assetClass: folder,
    group: INITIAL_ASSET_NAMES.includes(name) ? "initial" : "stream",
    limits: CLASS_LIMITS[folder],
  };
}

export function floorPowerOfTwo(value: number): number {
  if (value < 1) return 1;
  return 2 ** Math.floor(Math.log2(value));
}

/**
 * The size a texture is shipped at: the nearest lower power of two on each side, never above the
 * class limit and never larger than the source (no upscaling).
 */
export function fitTextureSize(width: number, height: number, max: number): [number, number] {
  return [Math.min(floorPowerOfTwo(width), max), Math.min(floorPowerOfTwo(height), max)];
}
