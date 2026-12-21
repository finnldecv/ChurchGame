// What a GLB contains, read from its JSON and binary chunk only (no decoding, no GPU), so it also
// works on Draco and KTX2 files. Used by the build (manifest triangle count) and the check.

export interface TextureInfo {
  name: string;
  mimeType: string;
  width: number | null;
  height: number | null;
}

export interface GlbReport {
  bytes: number;
  /** Triangles of the meshes that are drawn (`*_collider` nodes are left out). */
  triangles: number;
  materials: number;
  textures: TextureInfo[];
  extensionsUsed: string[];
  clips: string[];
  meshCount: number;
}

interface BufferView {
  byteOffset?: number;
  byteLength: number;
}
interface Json {
  nodes?: { name?: string; mesh?: number }[];
  meshes?: {
    primitives?: { mode?: number; indices?: number; attributes?: Record<string, number> }[];
  }[];
  accessors?: { count?: number }[];
  materials?: unknown[];
  images?: { name?: string; mimeType?: string; bufferView?: number; uri?: string }[];
  bufferViews?: BufferView[];
  animations?: { name?: string }[];
  extensionsUsed?: string[];
}

const GLB_MAGIC = 0x46546c67;
const CHUNK_JSON = 0x4e4f534a;
const CHUNK_BIN = 0x004e4942;

export function readGlbChunks(bytes: Uint8Array): { json: Json; bin: Uint8Array } {
  if (bytes.length < 20) throw new Error("file is too short to be a GLB");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(0, true) !== GLB_MAGIC) throw new Error("not a GLB (bad magic)");
  let json: Json | null = null;
  let bin: Uint8Array = new Uint8Array(0);
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const length = view.getUint32(offset, true);
    const type = view.getUint32(offset + 4, true);
    const start = offset + 8;
    if (start + length > bytes.length) throw new Error("GLB chunk runs past the end of the file");
    if (type === CHUNK_JSON) {
      json = JSON.parse(new TextDecoder().decode(bytes.subarray(start, start + length))) as Json;
    } else if (type === CHUNK_BIN) {
      bin = bytes.subarray(start, start + length);
    }
    offset = start + length;
  }
  if (!json) throw new Error("GLB has no JSON chunk");
  return { json, bin };
}

/** Width and height of a PNG, JPEG or KTX2 image, or null for a format this does not read. */
export function imageSize(image: Uint8Array): [number, number] | null {
  const view = new DataView(image.buffer, image.byteOffset, image.byteLength);
  if (image.length >= 24 && view.getUint32(0, false) === 0x89504e47) {
    return [view.getUint32(16, false), view.getUint32(20, false)];
  }
  // KTX2: 0xAB 'K' 'T' 'X' ' ' '2' '0' 0xBB, then vkFormat, typeSize, pixelWidth, pixelHeight.
  if (image.length >= 28 && image[0] === 0xab && image[1] === 0x4b && image[2] === 0x54) {
    return [view.getUint32(20, true), view.getUint32(24, true)];
  }
  if (image.length > 4 && image[0] === 0xff && image[1] === 0xd8) {
    let at = 2;
    while (at + 9 < image.length) {
      if (image[at] !== 0xff) return null;
      const marker = image[at + 1]!;
      const length = view.getUint16(at + 2, false);
      if (
        marker >= 0xc0 &&
        marker <= 0xcf &&
        marker !== 0xc4 &&
        marker !== 0xc8 &&
        marker !== 0xcc
      ) {
        return [view.getUint16(at + 7, false), view.getUint16(at + 5, false)];
      }
      at += 2 + length;
    }
  }
  return null;
}

export function reportGlb(bytes: Uint8Array): GlbReport {
  const { json, bin } = readGlbChunks(bytes);
  const accessors = json.accessors ?? [];
  const meshes = json.meshes ?? [];
  let triangles = 0;
  let meshCount = 0;
  for (const node of json.nodes ?? []) {
    if (node.mesh === undefined || (node.name ?? "").endsWith("_collider")) continue;
    meshCount++;
    for (const primitive of meshes[node.mesh]?.primitives ?? []) {
      if (primitive.mode !== undefined && primitive.mode !== 4) continue;
      const source = primitive.indices ?? primitive.attributes?.POSITION;
      triangles += Math.floor((accessors[source ?? -1]?.count ?? 0) / 3);
    }
  }
  const textures: TextureInfo[] = (json.images ?? []).map((image, index) => {
    const view = image.bufferView !== undefined ? json.bufferViews?.[image.bufferView] : undefined;
    const data = view
      ? bin.subarray(view.byteOffset ?? 0, (view.byteOffset ?? 0) + view.byteLength)
      : null;
    const size = data ? imageSize(data) : null;
    return {
      name: image.name ?? image.uri ?? `image ${index}`,
      mimeType: image.mimeType ?? "",
      width: size ? size[0] : null,
      height: size ? size[1] : null,
    };
  });
  return {
    bytes: bytes.length,
    triangles,
    materials: json.materials?.length ?? 0,
    textures,
    extensionsUsed: json.extensionsUsed ?? [],
    clips: (json.animations ?? []).map((a) => a.name ?? ""),
    meshCount,
  };
}
