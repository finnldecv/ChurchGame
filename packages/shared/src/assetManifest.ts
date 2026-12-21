import { z } from "zod";

// Asset manifest (Spec 30 reads it, Spec 33 writes it). One definition for the writer and the
// reader (invariant 4). The reader never throws: a bad manifest means "use the grey-box".

export const ASSET_MANIFEST_VERSION = 1;
export const ASSET_CLASSES = ["area", "prop", "decor", "avatar", "fx"] as const;
export type AssetClass = (typeof ASSET_CLASSES)[number];
/** `initial` loads with the first screen (the courtyard); `stream` loads after the join. */
export const ASSET_GROUPS = ["initial", "stream"] as const;
export type AssetGroup = (typeof ASSET_GROUPS)[number];

export const DEFAULT_DRACO_DECODER_PATH = "/assets/decoders/draco/";
export const DEFAULT_BASIS_TRANSCODER_PATH = "/assets/decoders/basis/";

/** A path on this origin. A full URL (another host) or a protocol-relative one is refused. */
const sameOriginPath = z
  .string()
  .regex(/^\/(?!\/)[^\s\\]*$/, "must be a path on this origin, starting with one slash");

export const assetLightmapSchema = z.object({
  /** The KTX2 lightmap texture of an interior area. */
  url: sameOriginPath,
  /** `material.lightMapIntensity`. */
  intensity: z.number().min(0).max(10),
});

export const assetEntrySchema = z.object({
  url: sameOriginPath,
  bytes: z.number().int().nonnegative(),
  triangles: z.number().int().nonnegative(),
  class: z.enum(ASSET_CLASSES),
  group: z.enum(ASSET_GROUPS),
  lightmap: assetLightmapSchema.optional(),
});
export type AssetEntry = z.infer<typeof assetEntrySchema>;

export const assetNameSchema = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);

/** The strict shape, for the pipeline that writes the file. */
export const assetManifestSchema = z.object({
  v: z.literal(ASSET_MANIFEST_VERSION),
  assets: z.record(assetNameSchema, assetEntrySchema),
  decoders: z.object({ draco: sameOriginPath, basis: sameOriginPath }),
});

export interface AssetManifest {
  assets: Readonly<Record<string, AssetEntry>>;
  decoders: { draco: string; basis: string };
}

export const EMPTY_ASSET_MANIFEST: AssetManifest = {
  assets: {},
  decoders: { draco: DEFAULT_DRACO_DECODER_PATH, basis: DEFAULT_BASIS_TRANSCODER_PATH },
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function decoderPath(value: unknown, fallback: string): string {
  const parsed = sameOriginPath.safeParse(value);
  if (!parsed.success) return fallback;
  return parsed.data.endsWith("/") ? parsed.data : `${parsed.data}/`;
}

/**
 * Reads whatever the server sent. Never throws and never returns a partial entry: a wrong version
 * or a non-object gives the empty manifest, a bad entry is dropped on its own (the others stay),
 * unknown keys are ignored. An absent entry means "draw the grey-box".
 */
export function parseAssetManifest(input: unknown): AssetManifest {
  if (!isRecord(input) || input.v !== ASSET_MANIFEST_VERSION) return EMPTY_ASSET_MANIFEST;
  const assets: Record<string, AssetEntry> = {};
  if (isRecord(input.assets)) {
    for (const [name, raw] of Object.entries(input.assets)) {
      if (!assetNameSchema.safeParse(name).success) continue;
      const entry = assetEntrySchema.safeParse(raw);
      if (entry.success) assets[name] = entry.data;
    }
  }
  const decoders = isRecord(input.decoders) ? input.decoders : {};
  return {
    assets,
    decoders: {
      draco: decoderPath(decoders.draco, DEFAULT_DRACO_DECODER_PATH),
      basis: decoderPath(decoders.basis, DEFAULT_BASIS_TRANSCODER_PATH),
    },
  };
}
