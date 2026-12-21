// A tiny GLB made by hand in code, for tests (Spec 30): a box with an optional second UV set and
// optional named empty nodes. Not a shipped asset and never written to `public/assets/`.

export interface FixtureNode {
  name: string;
  translation?: [number, number, number];
}

export interface BoxGlbOptions {
  /** Box size in m. Default 1 x 1 x 1. */
  size?: [number, number, number];
  /** Box center in m. Default the origin. */
  center?: [number, number, number];
  /** Name of the box's node and mesh. Default `box`. */
  name?: string;
  /** Adds a `TEXCOORD_1` attribute (the lightmap UV set). */
  withUv1?: boolean;
  /** Extra empty nodes next to the box (for example `seat_surface`). */
  nodes?: FixtureNode[];
  /** Extra boxes (for example a `floor` or a `*_collider`), each with its own node name. */
  extraBoxes?: { name: string; size: [number, number, number]; center: [number, number, number] }[];
}

const CORNERS: [number, number, number][] = [
  [-1, -1, -1],
  [1, -1, -1],
  [1, 1, -1],
  [-1, 1, -1],
  [-1, -1, 1],
  [1, -1, 1],
  [1, 1, 1],
  [-1, 1, 1],
];
const INDICES = [
  0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 0, 4, 5, 0, 5, 1, 3, 2, 6, 3, 6, 7, 1, 5, 6, 1, 6, 2, 0, 3, 7,
  0, 7, 4,
];

function pad4(length: number): number {
  return (4 - (length % 4)) % 4;
}

export function buildBoxGlb(options: BoxGlbOptions = {}): Uint8Array {
  const boxes = [
    {
      name: options.name ?? "box",
      size: options.size ?? [1, 1, 1],
      center: options.center ?? [0, 0, 0],
    },
    ...(options.extraBoxes ?? []),
  ];
  const buffers: Uint8Array[] = [];
  const bufferViews: object[] = [];
  const accessors: object[] = [];
  const meshes: object[] = [];
  const nodes: object[] = [];
  let offset = 0;

  const push = (data: Uint8Array, target: number): number => {
    const padded = new Uint8Array(data.length + pad4(data.length));
    padded.set(data);
    buffers.push(padded);
    bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: data.length, target });
    offset += padded.length;
    return bufferViews.length - 1;
  };

  boxes.forEach((box, index) => {
    const positions = new Float32Array(
      CORNERS.flatMap(([x, y, z]) => [
        box.center[0] + (x * box.size[0]) / 2,
        box.center[1] + (y * box.size[1]) / 2,
        box.center[2] + (z * box.size[2]) / 2,
      ]),
    );
    const min = [0, 1, 2].map((axis) =>
      Math.min(...CORNERS.map((_, i) => positions[i * 3 + axis]!)),
    );
    const max = [0, 1, 2].map((axis) =>
      Math.max(...CORNERS.map((_, i) => positions[i * 3 + axis]!)),
    );
    const positionView = push(new Uint8Array(positions.buffer), 34962);
    accessors.push({
      bufferView: positionView,
      componentType: 5126,
      count: 8,
      type: "VEC3",
      min,
      max,
    });
    const positionAccessor = accessors.length - 1;
    const attributes: Record<string, number> = { POSITION: positionAccessor };
    if (options.withUv1 && index === 0) {
      const uv = new Float32Array(CORNERS.flatMap(([x, y]) => [(x + 1) / 2, (y + 1) / 2]));
      accessors.push({
        bufferView: push(new Uint8Array(uv.buffer), 34962),
        componentType: 5126,
        count: 8,
        type: "VEC2",
      });
      attributes.TEXCOORD_1 = accessors.length - 1;
    }
    const indices = new Uint16Array(INDICES);
    accessors.push({
      bufferView: push(new Uint8Array(indices.buffer), 34963),
      componentType: 5123,
      count: 36,
      type: "SCALAR",
    });
    meshes.push({ name: box.name, primitives: [{ attributes, indices: accessors.length - 1 }] });
    nodes.push({ name: box.name, mesh: meshes.length - 1 });
  });
  for (const node of options.nodes ?? []) {
    nodes.push({ name: node.name, ...(node.translation ? { translation: node.translation } : {}) });
  }

  const binary = new Uint8Array(offset);
  let cursor = 0;
  for (const chunk of buffers) {
    binary.set(chunk, cursor);
    cursor += chunk.length;
  }
  const json = {
    asset: { version: "2.0" },
    scene: 0,
    scenes: [{ nodes: nodes.map((_, i) => i) }],
    nodes,
    meshes,
    accessors,
    bufferViews,
    buffers: [{ byteLength: binary.length }],
  };
  const jsonBytes = new TextEncoder().encode(JSON.stringify(json));
  const jsonPadded = new Uint8Array(jsonBytes.length + pad4(jsonBytes.length)).fill(0x20);
  jsonPadded.set(jsonBytes);

  const total = 12 + 8 + jsonPadded.length + 8 + binary.length;
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  view.setUint32(0, 0x46546c67, true); // "glTF"
  view.setUint32(4, 2, true);
  view.setUint32(8, total, true);
  view.setUint32(12, jsonPadded.length, true);
  view.setUint32(16, 0x4e4f534a, true); // "JSON"
  out.set(jsonPadded, 20);
  const binStart = 20 + jsonPadded.length;
  view.setUint32(binStart, binary.length, true);
  view.setUint32(binStart + 4, 0x004e4942, true); // "BIN\0"
  out.set(binary, binStart + 8);
  return out;
}
