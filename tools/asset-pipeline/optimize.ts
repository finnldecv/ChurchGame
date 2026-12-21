import { NodeIO, type Document, type Transform } from "@gltf-transform/core";
import { ALL_EXTENSIONS, KHRTextureBasisu } from "@gltf-transform/extensions";
import { dedup, draco, prune, resample, weld } from "@gltf-transform/functions";
import draco3d from "draco3dgltf";
import sharp from "sharp";
import type { Ktx2Encoder } from "./ktx2";
import { fitTextureSize, type AssetPlan } from "./plan";

// The gltf-transform chain (plan section 3): dedup, prune, weld, resample (animations), resize
// textures, KTX2, Draco. `quantize` is not combined with Draco. Pure of the file system: bytes in,
// bytes out, so tests run it on fixtures.

export class OptimizeError extends Error {}

let ioPromise: Promise<NodeIO> | null = null;

/** A reader and writer that know every extension and have the Draco encoder and decoder. */
export function createIo(): Promise<NodeIO> {
  ioPromise ??= (async () => {
    const [encoder, decoder] = await Promise.all([
      draco3d.createEncoderModule(),
      draco3d.createDecoderModule(),
    ]);
    return new NodeIO()
      .registerExtensions(ALL_EXTENSIONS)
      .registerDependencies({ "draco3d.encoder": encoder, "draco3d.decoder": decoder });
  })();
  return ioPromise;
}

/** Resizes every texture to the plan's size (power of two, never up) and re-encodes as PNG. */
async function normalizeTextures(document: Document, plan: AssetPlan): Promise<void> {
  for (const texture of document.getRoot().listTextures()) {
    const image = texture.getImage();
    if (!image) continue;
    const metadata = await sharp(image).metadata();
    if (!metadata.width || !metadata.height) {
      throw new OptimizeError(`texture "${texture.getName()}" has no readable size`);
    }
    const [width, height] = fitTextureSize(
      metadata.width,
      metadata.height,
      plan.limits.maxTextureSize,
    );
    const resized =
      width === metadata.width && height === metadata.height
        ? sharp(image)
        : sharp(image).resize(width, height, { kernel: "lanczos3", fit: "fill" });
    texture.setImage(new Uint8Array(await resized.png().toBuffer())).setMimeType("image/png");
  }
}

function colorTextureSet(document: Document): Set<unknown> {
  const colors = new Set<unknown>();
  for (const material of document.getRoot().listMaterials()) {
    const base = material.getBaseColorTexture();
    const emissive = material.getEmissiveTexture();
    if (base) colors.add(base);
    if (emissive) colors.add(emissive);
  }
  return colors;
}

async function compressTextures(
  document: Document,
  plan: AssetPlan,
  encoder: Ktx2Encoder,
): Promise<void> {
  const colors = colorTextureSet(document);
  const textures = document.getRoot().listTextures();
  if (textures.length === 0) return;
  for (const texture of textures) {
    const image = texture.getImage();
    if (!image) continue;
    const ktx2 = await encoder({
      image,
      mode: plan.limits.ktx2Mode,
      srgb: colors.has(texture),
    });
    texture.setImage(ktx2).setMimeType("image/ktx2");
  }
  document.createExtension(KHRTextureBasisu).setRequired(true);
}

export interface OptimizeOptions {
  /** Needed only for a file that has textures. */
  ktx2: Ktx2Encoder | null;
}

export async function optimizeGlb(
  input: Uint8Array,
  plan: AssetPlan,
  options: OptimizeOptions,
): Promise<Uint8Array> {
  const io = await createIo();
  const document = await io.readBinary(input);
  const hasTextures = document.getRoot().listTextures().length > 0;
  if (hasTextures && !options.ktx2) {
    throw new OptimizeError(`${plan.name} has textures but no KTX2 encoder is available`);
  }
  const transforms: Transform[] = [
    dedup(),
    // Empty nodes carry meaning here (`seat_surface`, `*_collider`, bones), and the second UV set
    // of a lightmapped area has no texture in the file: keep both.
    prune({ keepLeaves: true, keepAttributes: true, keepExtras: true }),
    weld(),
  ];
  if (document.getRoot().listAnimations().length > 0) transforms.push(resample());
  await document.transform(...transforms);
  await normalizeTextures(document, plan);
  if (hasTextures && options.ktx2) await compressTextures(document, plan, options.ktx2);
  await document.transform(
    draco({
      method: "edgebreaker",
      quantizePosition: 14,
      quantizeNormal: 10,
      quantizeTexcoord: 12,
      quantizeColor: 8,
      quantizeGeneric: plan.limits.quantizeGeneric,
      quantizationVolume: "mesh",
    }),
  );
  return io.writeBinary(document);
}

/** Resizes a lightmap sidecar to a power of two within `max` and re-encodes it as PNG. */
export async function prepareLightmap(image: Uint8Array, max: number): Promise<Uint8Array> {
  const metadata = await sharp(image).metadata();
  if (!metadata.width || !metadata.height) throw new OptimizeError("lightmap has no readable size");
  const [width, height] = fitTextureSize(metadata.width, metadata.height, max);
  return new Uint8Array(
    await sharp(image).resize(width, height, { kernel: "lanczos3", fit: "fill" }).png().toBuffer(),
  );
}
