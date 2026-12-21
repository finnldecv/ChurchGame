import { Document, NodeIO, type Accessor, type Node } from "@gltf-transform/core";
import sharp from "sharp";
import type { Ktx2Encoder } from "./ktx2";

// Small GLBs made in memory for tests (Spec 33). Never stored under `public/assets/` or
// `assets-src/`. They are valid glTF, not art.

const io = new NodeIO();

async function pngOfSize(size: number): Promise<Uint8Array> {
  const data = Buffer.alloc(size * size * 3);
  for (let i = 0; i < data.length; i++) data[i] = (i * 7 + (i >> 8)) & 255;
  return new Uint8Array(
    await sharp(data, { raw: { width: size, height: size, channels: 3 } })
      .png({ compressionLevel: 1 })
      .toBuffer(),
  );
}

/** Triangles with distinct vertices, inside a box of the given height (the first one is tall). */
function triangleSoup(count: number, height: number) {
  const positions = new Float32Array(count * 9);
  const uvs = new Float32Array(count * 6);
  const indices = new Uint16Array(count * 3);
  for (let i = 0; i < count; i++) {
    const x = (i % 90) * 0.01;
    const z = Math.floor(i / 90) * 0.01;
    const top = i === 0 ? height : 0.05;
    positions.set([x, 0, z, x + 0.005, 0, z, x, top, z], i * 9);
    uvs.set([0, 0, 1, 0, 0, 1], i * 6);
    indices.set([i * 3, i * 3 + 1, i * 3 + 2], i * 3);
  }
  return { positions, uvs, indices };
}

function accessor(
  document: Document,
  type: "SCALAR" | "VEC2" | "VEC3" | "VEC4" | "MAT4",
  array: Float32Array<ArrayBuffer> | Uint16Array<ArrayBuffer>,
): Accessor {
  return document
    .createAccessor()
    .setType(type)
    .setArray(array)
    .setBuffer(document.getRoot().listBuffers()[0]!);
}

export interface PropOptions {
  triangles?: number;
  /** Side of a square base color texture. 0 for none. */
  textureSize?: number;
  /** Adds a second UV set (TEXCOORD_1), as a lightmapped area has. */
  secondUv?: boolean;
  height?: number;
  /** Adds an empty node with this name (`seat_surface`) at y = 0.45. */
  markerNode?: string;
  /** Adds a collider mesh named `<name>_collider`. */
  collider?: boolean;
  materials?: number;
  /** Adds a flat floor node named `floor`, centered on the origin: [width, depth] in meters. */
  floor?: [number, number];
}

export async function makeModelGlb(name: string, options: PropOptions = {}): Promise<Uint8Array> {
  const { triangles = 400, textureSize = 0, height = 1, materials = 1 } = options;
  const document = new Document();
  document.createBuffer();
  const soup = triangleSoup(triangles, height);
  const mesh = document.createMesh(name);
  for (let m = 0; m < materials; m++) {
    const material = document.createMaterial(`${name}-material-${m}`);
    if (m === 0 && textureSize > 0) {
      const texture = document
        .createTexture(`${name}-atlas`)
        .setImage(await pngOfSize(textureSize))
        .setMimeType("image/png");
      material.setBaseColorTexture(texture);
    }
    const primitive = document
      .createPrimitive()
      .setAttribute("POSITION", accessor(document, "VEC3", soup.positions))
      .setAttribute("TEXCOORD_0", accessor(document, "VEC2", soup.uvs))
      .setIndices(accessor(document, "SCALAR", soup.indices))
      .setMaterial(material);
    if (options.secondUv) {
      primitive.setAttribute("TEXCOORD_1", accessor(document, "VEC2", soup.uvs.slice()));
    }
    mesh.addPrimitive(primitive);
    // Each extra material gets its own triangle soup so dedup cannot merge the primitives.
    if (m + 1 < materials) soup.positions.set(soup.positions.map((v) => v + 0.5));
  }
  const scene = document.createScene();
  scene.addChild(document.createNode(name).setMesh(mesh));
  if (options.floor) {
    const [w, d] = options.floor;
    const floorMesh = document.createMesh("floor").addPrimitive(
      document
        .createPrimitive()
        .setAttribute(
          "POSITION",
          accessor(
            document,
            "VEC3",
            new Float32Array([
              -w / 2,
              0,
              -d / 2,
              w / 2,
              0,
              -d / 2,
              w / 2,
              0,
              d / 2,
              -w / 2,
              0,
              d / 2,
            ]),
          ),
        )
        .setIndices(accessor(document, "SCALAR", new Uint16Array([0, 2, 1, 0, 3, 2]))),
    );
    scene.addChild(document.createNode("floor").setMesh(floorMesh));
  }
  if (options.markerNode) {
    scene.addChild(document.createNode(options.markerNode).setTranslation([0, 0.45, 0]));
  }
  if (options.collider) {
    const box = triangleSoup(12, 0.5);
    const colliderMesh = document.createMesh(`${name}_collider`).addPrimitive(
      document
        .createPrimitive()
        .setAttribute("POSITION", accessor(document, "VEC3", box.positions))
        .setIndices(accessor(document, "SCALAR", box.indices)),
    );
    scene.addChild(document.createNode(`${name}_collider`).setMesh(colliderMesh));
  }
  return io.writeBinary(document);
}

export const FIXTURE_CLIPS = ["idle", "walk", "run", "sit", "kneel", "pray", "wave", "bow"];

export interface AvatarOptions {
  /** Triangles of the body mesh (each outfit mesh has one). */
  bodyTriangles?: number;
  omitClips?: readonly string[];
  atlasSize?: number;
  extraMaterial?: boolean;
  omitMask?: boolean;
}

/** A skinned two-bone avatar, 1.4 m tall, one body and three outfit meshes with the mask attribute. */
export async function makeAvatarGlb(options: AvatarOptions = {}): Promise<Uint8Array> {
  const { bodyTriangles = 1, atlasSize = 512 } = options;
  const document = new Document();
  document.createBuffer();
  const root: Node = document.createNode("root");
  const head: Node = document.createNode("head").setTranslation([0, 1.4, 0]);
  root.addChild(head);
  const ibm = new Float32Array(32);
  ibm.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], 0);
  ibm.set([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, -1.4, 0, 1], 16);
  const skin = document
    .createSkin("armature")
    .addJoint(root)
    .addJoint(head)
    .setInverseBindMatrices(accessor(document, "MAT4", ibm));

  const atlas = document
    .createTexture("avatar-atlas")
    .setImage(await pngOfSize(atlasSize))
    .setMimeType("image/png");
  const material = document.createMaterial("avatar").setBaseColorTexture(atlas);
  const scene = document.createScene().addChild(root);

  const addMesh = (name: string, triangleCount: number, mask: number | null) => {
    const soup = triangleSoup(triangleCount, 1.4);
    const vertices = triangleCount * 3;
    const joints = new Uint16Array(vertices * 4);
    const weights = new Float32Array(vertices * 4);
    for (let v = 0; v < vertices; v++) {
      joints[v * 4] = v % 2;
      weights[v * 4] = 1;
    }
    const primitive = document
      .createPrimitive()
      .setAttribute("POSITION", accessor(document, "VEC3", soup.positions))
      .setAttribute("TEXCOORD_0", accessor(document, "VEC2", soup.uvs))
      .setAttribute("JOINTS_0", accessor(document, "VEC4", joints))
      .setAttribute("WEIGHTS_0", accessor(document, "VEC4", weights))
      .setIndices(accessor(document, "SCALAR", soup.indices))
      .setMaterial(material);
    if (mask !== null) {
      primitive.setAttribute(
        "_OUTFIT_MASK",
        accessor(document, "SCALAR", new Float32Array(vertices).fill(mask)),
      );
    }
    const mesh = document.createMesh(name).addPrimitive(primitive);
    if (name === "avatar-body" && options.extraMaterial) {
      // A second primitive with its own material (a second material in the file).
      mesh.addPrimitive(
        document
          .createPrimitive()
          .setAttribute(
            "POSITION",
            accessor(document, "VEC3", new Float32Array([0, 0, 1, 0.1, 0, 1, 0, 0.1, 1])),
          )
          .setAttribute("JOINTS_0", accessor(document, "VEC4", new Uint16Array(12)))
          .setAttribute(
            "WEIGHTS_0",
            accessor(document, "VEC4", new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0])),
          )
          .setIndices(accessor(document, "SCALAR", new Uint16Array([0, 1, 2])))
          .setMaterial(document.createMaterial("extra")),
      );
    }
    scene.addChild(document.createNode(name).setMesh(mesh).setSkin(skin));
  };
  addMesh("avatar-body", bodyTriangles, 0);
  for (const style of ["outfit_1", "outfit_2", "outfit_3"]) {
    addMesh(style, 1, options.omitMask ? null : 1);
  }
  const omit = new Set(options.omitClips ?? []);
  for (const clipName of FIXTURE_CLIPS) {
    if (omit.has(clipName)) continue;
    const sampler = document
      .createAnimationSampler()
      .setInput(accessor(document, "SCALAR", new Float32Array([0, 1])))
      .setOutput(accessor(document, "VEC3", new Float32Array([0, 0, 0, 0, 0.1, 0])));
    const channel = document
      .createAnimationChannel()
      .setTargetNode(root)
      .setTargetPath("translation")
      .setSampler(sampler);
    document.createAnimation(clipName).addSampler(sampler).addChannel(channel);
  }
  return io.writeBinary(document);
}

/** A KTX2 stand-in for tests: a real header (identifier and size) and no pixels. */
export function fakeKtx2(width: number, height: number): Uint8Array {
  const bytes = new Uint8Array(80);
  bytes.set([0xab, 0x4b, 0x54, 0x58, 0x20, 0x32, 0x30, 0xbb, 0x0d, 0x0a, 0x1a, 0x0a]);
  const view = new DataView(bytes.buffer);
  view.setUint32(20, width, true);
  view.setUint32(24, height, true);
  return bytes;
}

/** An encoder that reads the PNG's size and returns a header-only KTX2 of the same size. */
export const stubKtx2Encoder: Ktx2Encoder = async ({ image }) => {
  const { width, height } = await sharp(image).metadata();
  return fakeKtx2(width ?? 1, height ?? 1);
};
