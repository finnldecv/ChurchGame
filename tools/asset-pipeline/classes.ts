import { ASSET_CLASSES, type AssetClass } from "@church/shared";

// Per-class limits (art guide section 5). One table, shared by the build (which sizes textures and
// picks the KTX2 mode) and the check (which fails a file that goes over). The limits may be tuned
// in Spec 37 but never loosen plan section 6.

export interface ClassLimits {
  /** Triangles per file (a rigged avatar is checked by its own contract, see `check.ts`). */
  maxTriangles: number;
  maxMaterials: number;
  /** The side of the largest texture the build produces and the check accepts, in pixels. */
  maxTextureSize: number;
  /** Shipped file size in bytes. */
  maxBytes: number;
  /** ETC1S is small, UASTC keeps quality where it shows (faces on the avatar atlas). */
  ktx2Mode: "etc1s" | "uastc";
  /** Draco quantization for generic attributes (weights, outfit mask): more bits for the avatar. */
  quantizeGeneric: number;
}

export const CLASS_LIMITS: Readonly<Record<AssetClass, ClassLimits>> = {
  area: {
    maxTriangles: 60_000,
    maxMaterials: 4,
    maxTextureSize: 1024,
    maxBytes: 1_500_000,
    ktx2Mode: "etc1s",
    quantizeGeneric: 12,
  },
  prop: {
    maxTriangles: 10_000,
    maxMaterials: 1,
    maxTextureSize: 1024,
    maxBytes: 500_000,
    ktx2Mode: "etc1s",
    quantizeGeneric: 12,
  },
  decor: {
    maxTriangles: 10_000,
    maxMaterials: 1,
    maxTextureSize: 1024,
    maxBytes: 300_000,
    ktx2Mode: "etc1s",
    quantizeGeneric: 12,
  },
  avatar: {
    maxTriangles: 5_000,
    maxMaterials: 1,
    maxTextureSize: 512,
    maxBytes: 400_000,
    ktx2Mode: "uastc",
    quantizeGeneric: 16,
  },
  fx: {
    maxTriangles: 10_000,
    maxMaterials: 1,
    maxTextureSize: 256,
    maxBytes: 100_000,
    ktx2Mode: "etc1s",
    quantizeGeneric: 12,
  },
};

export function isAssetClass(value: string): value is AssetClass {
  return (ASSET_CLASSES as readonly string[]).includes(value);
}

/** The lightmap of an interior area (a sidecar texture, Spec 30). */
export const LIGHTMAP_MAX_SIZE = 1024;
export const LIGHTMAP_INTENSITY = 1;

/** Assets that load with the first screen. Everything else streams after the join. */
export const INITIAL_ASSET_NAMES: readonly string[] = ["area-courtyard"];

/** The initial download limit of plan section 6, in bytes (a round 15 MB, not 15 MiB). */
export const INITIAL_DOWNLOAD_LIMIT_BYTES = 15_000_000;

/** A source file over this size is refused. */
export const MAX_SOURCE_BYTES = 64 * 1024 * 1024;

export const DRACO_DECODER_FILES = [
  "draco_decoder.js",
  "draco_decoder.wasm",
  "draco_wasm_wrapper.js",
] as const;
export const BASIS_TRANSCODER_FILES = ["basis_transcoder.js", "basis_transcoder.wasm"] as const;
