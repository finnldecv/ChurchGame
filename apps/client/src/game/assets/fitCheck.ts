import {
  BENCHES,
  CANDLE_STAND,
  DECOR,
  DECOR_KINDS,
  PEWS,
  PRAYER_WALL,
  SEAT_SURFACE_HEIGHT,
  WELCOME_BOARD,
  WORLD_AREAS,
  type AreaId,
  type DecorKind,
  type FurnitureBox,
} from "@church/shared";
import { AVATAR_ASSET_NAME } from "./assetNames";
import {
  AVATAR_FEET_TOLERANCE,
  AVATAR_HEIGHT,
  AVATAR_HEIGHT_TOLERANCE,
  checkAvatarJson,
  type AvatarGltfJson,
} from "../avatar/avatarContract";

// The fit check (Spec 30): a shipped model must fit the shared layout. The layout is the source of
// truth (invariant 4); a model that does not fit fails loudly here, never silently in the game.
// It reads the glTF JSON only (accessor min/max), so it also works on Draco files.

export const AREA_FLOOR_TOLERANCE = 0.05;
export const PROP_TOLERANCE = 0.1;
export const SEAT_TOLERANCE = 0.03;
/** Walls are centered on the area edge, so they may reach half a wall thickness past it. */
export const AREA_WALL_OVERHANG = 0.25;
/** The node an area model names its floor, so the floor fit is not confused by walls. */
export const FLOOR_NODE = "floor";
/** The node a pew or bench model names for the seat surface (its y is the seat height). */
export const SEAT_NODE = "seat_surface";

export interface Bounds {
  min: [number, number, number];
  max: [number, number, number];
}

interface GltfJson {
  scene?: number;
  scenes?: { nodes?: number[] }[];
  nodes?: GltfNode[];
  meshes?: { primitives?: { attributes?: Record<string, number> }[] }[];
  accessors?: { min?: number[]; max?: number[] }[];
}
interface GltfNode {
  name?: string;
  mesh?: number;
  children?: number[];
  matrix?: number[];
  translation?: number[];
  rotation?: number[];
  scale?: number[];
}

export interface ParsedGlb {
  json: GltfJson;
}

const GLB_MAGIC = 0x46546c67;
const JSON_CHUNK = 0x4e4f534a;

/** Reads the JSON chunk of a GLB. Throws a plain Error on anything that is not a GLB. */
export function parseGlb(bytes: Uint8Array): ParsedGlb {
  if (bytes.length < 20) throw new Error("file is too short to be a GLB");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(0, true) !== GLB_MAGIC) throw new Error("not a GLB (bad magic)");
  const length = view.getUint32(12, true);
  if (view.getUint32(16, true) !== JSON_CHUNK || 20 + length > bytes.length) {
    throw new Error("GLB has no JSON chunk");
  }
  const text = new TextDecoder().decode(bytes.subarray(20, 20 + length));
  return { json: JSON.parse(text) as GltfJson };
}

type Mat4 = number[]; // column-major, like glTF

const IDENTITY: Mat4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

function multiply(a: Mat4, b: Mat4): Mat4 {
  const out = new Array<number>(16).fill(0);
  for (let col = 0; col < 4; col++) {
    for (let row = 0; row < 4; row++) {
      let sum = 0;
      for (let k = 0; k < 4; k++) sum += a[k * 4 + row]! * b[col * 4 + k]!;
      out[col * 4 + row] = sum;
    }
  }
  return out;
}

function localMatrix(node: GltfNode): Mat4 {
  if (node.matrix && node.matrix.length === 16) return node.matrix;
  const [tx = 0, ty = 0, tz = 0] = node.translation ?? [];
  const [qx = 0, qy = 0, qz = 0, qw = 1] = node.rotation ?? [];
  const [sx = 1, sy = 1, sz = 1] = node.scale ?? [];
  const xx = qx * qx,
    yy = qy * qy,
    zz = qz * qz;
  const xy = qx * qy,
    xz = qx * qz,
    yz = qy * qz;
  const wx = qw * qx,
    wy = qw * qy,
    wz = qw * qz;
  return [
    (1 - 2 * (yy + zz)) * sx,
    2 * (xy + wz) * sx,
    2 * (xz - wy) * sx,
    0,
    2 * (xy - wz) * sy,
    (1 - 2 * (xx + zz)) * sy,
    2 * (yz + wx) * sy,
    0,
    2 * (xz + wy) * sz,
    2 * (yz - wx) * sz,
    (1 - 2 * (xx + yy)) * sz,
    0,
    tx,
    ty,
    tz,
    1,
  ];
}

function transformPoint(m: Mat4, x: number, y: number, z: number): [number, number, number] {
  return [
    m[0]! * x + m[4]! * y + m[8]! * z + m[12]!,
    m[1]! * x + m[5]! * y + m[9]! * z + m[13]!,
    m[2]! * x + m[6]! * y + m[10]! * z + m[14]!,
  ];
}

function emptyBounds(): Bounds {
  return { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
}

function isEmpty(bounds: Bounds): boolean {
  return bounds.min[0] > bounds.max[0];
}

function grow(bounds: Bounds, point: [number, number, number]): void {
  for (let axis = 0; axis < 3; axis++) {
    bounds.min[axis] = Math.min(bounds.min[axis]!, point[axis]!);
    bounds.max[axis] = Math.max(bounds.max[axis]!, point[axis]!);
  }
}

interface Walk {
  node: GltfNode;
  world: Mat4;
}

function walk(json: GltfJson): Walk[] {
  const nodes = json.nodes ?? [];
  const roots = json.scenes?.[json.scene ?? 0]?.nodes ?? [];
  const out: Walk[] = [];
  const seen = new Set<number>();
  const visit = (index: number, parent: Mat4) => {
    const node = nodes[index];
    if (!node || seen.has(index)) return;
    seen.add(index);
    const world = multiply(parent, localMatrix(node));
    out.push({ node, world });
    for (const child of node.children ?? []) visit(child, world);
  };
  for (const root of roots) visit(root, IDENTITY);
  return out;
}

export const COLLIDER_NODE_SUFFIX = "_collider";

function isUnderCollider(name: string | undefined): boolean {
  return (name ?? "").endsWith(COLLIDER_NODE_SUFFIX);
}

/**
 * The box around the meshes of a model (or of the nodes `only` accepts), from accessor min/max.
 * `*_collider` meshes are not part of the look and are left out. Null if nothing is drawn.
 */
export function modelBounds(
  parsed: ParsedGlb,
  only?: (name: string | undefined) => boolean,
): Bounds | null {
  const { json } = parsed;
  const bounds = emptyBounds();
  for (const { node, world } of walk(json)) {
    if (node.mesh === undefined || isUnderCollider(node.name)) continue;
    if (only && !only(node.name)) continue;
    for (const primitive of json.meshes?.[node.mesh]?.primitives ?? []) {
      const accessor = json.accessors?.[primitive.attributes?.POSITION ?? -1];
      if (!accessor?.min || !accessor.max) continue;
      const [x0, y0, z0] = accessor.min as [number, number, number];
      const [x1, y1, z1] = accessor.max as [number, number, number];
      for (const x of [x0, x1])
        for (const y of [y0, y1])
          for (const z of [z0, z1]) grow(bounds, transformPoint(world, x, y, z));
    }
  }
  return isEmpty(bounds) ? null : bounds;
}

/** World y of the first node with this name, or undefined. */
export function nodeHeight(parsed: ParsedGlb, name: string): number | undefined {
  const found = walk(parsed.json).find(({ node }) => node.name === name);
  return found ? found.world[13] : undefined;
}

export interface FitProblem {
  asset: string;
  message: string;
}

const cm = (meters: number) => `${(meters * 100).toFixed(1)} cm`;

function checkFootprint(
  asset: string,
  bounds: Bounds,
  box: Pick<FurnitureBox, "halfWidth" | "halfDepth">,
  problems: FitProblem[],
): void {
  const halfWidth = (bounds.max[0] - bounds.min[0]) / 2;
  const halfDepth = (bounds.max[2] - bounds.min[2]) / 2;
  if (Math.abs(halfWidth - box.halfWidth) > PROP_TOLERANCE) {
    problems.push({
      asset,
      message: `half width ${halfWidth.toFixed(3)} m, the layout has ${box.halfWidth} m (off by ${cm(Math.abs(halfWidth - box.halfWidth))}, max ${cm(PROP_TOLERANCE)})`,
    });
  }
  if (Math.abs(halfDepth - box.halfDepth) > PROP_TOLERANCE) {
    problems.push({
      asset,
      message: `half depth ${halfDepth.toFixed(3)} m, the layout has ${box.halfDepth} m (off by ${cm(Math.abs(halfDepth - box.halfDepth))}, max ${cm(PROP_TOLERANCE)})`,
    });
  }
}

function checkPivot(asset: string, bounds: Bounds, problems: FitProblem[]): void {
  const centerX = (bounds.min[0] + bounds.max[0]) / 2;
  const centerZ = (bounds.min[2] + bounds.max[2]) / 2;
  if (Math.abs(centerX) > PROP_TOLERANCE || Math.abs(centerZ) > PROP_TOLERANCE) {
    problems.push({
      asset,
      message: `pivot is not at the center of the footprint (center at x ${centerX.toFixed(2)}, z ${centerZ.toFixed(2)})`,
    });
  }
  if (Math.abs(bounds.min[1]) > PROP_TOLERANCE) {
    problems.push({
      asset,
      message: `floor is not at y = 0 (lowest point ${bounds.min[1].toFixed(2)} m)`,
    });
  }
}

const PROP_BOXES: Record<string, readonly Pick<FurnitureBox, "halfWidth" | "halfDepth">[]> = {
  "prop-pew": PEWS,
  "prop-bench": BENCHES,
  "prop-candle-stand": [CANDLE_STAND],
  "prop-welcome-board": [WELCOME_BOARD],
  "prop-prayer-wall": [PRAYER_WALL],
};

function checkArea(
  asset: string,
  area: AreaId,
  parsed: ParsedGlb,
  bounds: Bounds,
  problems: FitProblem[],
): void {
  const rect = WORLD_AREAS[area];
  const cx = (rect.minX + rect.maxX) / 2;
  const cz = (rect.minZ + rect.maxZ) / 2;
  const expected = {
    minX: rect.minX - cx,
    maxX: rect.maxX - cx,
    minZ: rect.minZ - cz,
    maxZ: rect.maxZ - cz,
  };
  const floor = modelBounds(parsed, (name) => name === FLOOR_NODE) ?? bounds;
  const sides: [string, number, number][] = [
    ["west edge", floor.min[0], expected.minX],
    ["east edge", floor.max[0], expected.maxX],
    ["north edge", floor.min[2], expected.minZ],
    ["south edge", floor.max[2], expected.maxZ],
  ];
  for (const [label, actual, want] of sides) {
    if (Math.abs(actual - want) > AREA_FLOOR_TOLERANCE) {
      problems.push({
        asset,
        message: `floor ${label} at ${actual.toFixed(3)} m, the layout has ${want} m (off by ${cm(Math.abs(actual - want))}, max ${cm(AREA_FLOOR_TOLERANCE)})`,
      });
    }
  }
  const overhang = Math.max(
    expected.minX - bounds.min[0],
    bounds.max[0] - expected.maxX,
    expected.minZ - bounds.min[2],
    bounds.max[2] - expected.maxZ,
  );
  if (overhang > AREA_WALL_OVERHANG) {
    problems.push({
      asset,
      message: `the model reaches ${cm(overhang)} outside the area (walls may reach ${cm(AREA_WALL_OVERHANG)})`,
    });
  }
  if (Math.abs(floor.min[1]) > AREA_FLOOR_TOLERANCE * 2) {
    problems.push({
      asset,
      message: `floor is not at y = 0 (lowest point ${floor.min[1].toFixed(2)} m)`,
    });
  }
}

/** The rigged avatar: the contract (bones, clips, one skinned mesh and material) and its size and pivot. */
function checkAvatar(
  asset: string,
  parsed: ParsedGlb,
  bounds: Bounds,
  problems: FitProblem[],
): void {
  for (const message of checkAvatarJson(parsed.json as AvatarGltfJson))
    problems.push({ asset, message });
  const height = bounds.max[1] - bounds.min[1];
  if (Math.abs(height - AVATAR_HEIGHT) > AVATAR_HEIGHT_TOLERANCE) {
    problems.push({
      asset,
      message: `the avatar is ${height.toFixed(2)} m tall, the contract is ${AVATAR_HEIGHT} m (max ${cm(AVATAR_HEIGHT_TOLERANCE)} off)`,
    });
  }
  if (Math.abs(bounds.min[1]) > AVATAR_FEET_TOLERANCE) {
    problems.push({
      asset,
      message: `the feet are not at y = 0 (lowest point ${bounds.min[1].toFixed(2)} m)`,
    });
  }
}

/**
 * Compares one model with the shared layout. `asset` is the manifest name (`area-nave`,
 * `prop-pew`, `decor-altar`). Returns the problems; none means it fits. Names it does not know
 * (fx) are not checked here. `avatar-base` follows the avatar contract (Spec 31).
 */
export function checkAssetFit(asset: string, bytes: Uint8Array): FitProblem[] {
  const problems: FitProblem[] = [];
  let parsed: ParsedGlb;
  try {
    parsed = parseGlb(bytes);
  } catch (error) {
    return [{ asset, message: error instanceof Error ? error.message : "unreadable file" }];
  }
  const bounds = modelBounds(parsed);
  if (!bounds) return [{ asset, message: "the model has no drawable mesh with position bounds" }];

  const area = (Object.keys(WORLD_AREAS) as AreaId[]).find((id) => asset === `area-${id}`);
  if (area) {
    checkArea(asset, area, parsed, bounds, problems);
    return problems;
  }

  const propBoxes = PROP_BOXES[asset];
  if (propBoxes) {
    const first = propBoxes[0]!;
    checkFootprint(asset, bounds, first, problems);
    checkPivot(asset, bounds, problems);
    if (asset === "prop-pew" || asset === "prop-bench") {
      const seat = nodeHeight(parsed, SEAT_NODE);
      if (seat === undefined) {
        problems.push({
          asset,
          message: `no node named ${SEAT_NODE}: a seat model must mark the seat surface`,
        });
      } else if (Math.abs(seat - SEAT_SURFACE_HEIGHT) > SEAT_TOLERANCE) {
        problems.push({
          asset,
          message: `seat surface at ${seat.toFixed(3)} m, the avatar sits at ${SEAT_SURFACE_HEIGHT} m (off by ${cm(Math.abs(seat - SEAT_SURFACE_HEIGHT))}, max ${cm(SEAT_TOLERANCE)})`,
        });
      }
    }
    return problems;
  }

  if (asset === AVATAR_ASSET_NAME) {
    checkAvatar(asset, parsed, bounds, problems);
    return problems;
  }

  const kind = (DECOR_KINDS as readonly string[]).find((k) => asset === `decor-${k}`) as
    DecorKind | undefined;
  if (kind) {
    const item = DECOR.find((d) => d.kind === kind);
    checkPivot(asset, bounds, problems);
    // A cuboid decor model must fill its footprint. A tree or a lantern may be wider than its trunk or post.
    if (item && item.shape === "cuboid") checkFootprint(asset, bounds, item, problems);
    return problems;
  }
  return problems;
}
