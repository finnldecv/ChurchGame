import type { FurnitureBox } from "./furniture";

// Decor layout (Spec 30): what the plan names beyond furniture (fountain, trees, lanterns,
// planters, flower beds) and the plain altar of the nave. One definition for the client (drawing
// and colliders) and the tests (invariant 4). Positions are design values, tuned by walking.
// Same conventions as `furniture.ts`: meters, XZ plane, north is -Z, `rotY` as in three.js.
//
// No symbol, figure, inscription or scripture is part of any decor item (art guide, not-invented list).

export const DECOR_KINDS = [
  "fountain",
  "tree",
  "lantern",
  "planter",
  "flower-bed",
  "altar",
] as const;
export type DecorKind = (typeof DECOR_KINDS)[number];

export interface DecorItem extends FurnitureBox {
  kind: DecorKind;
  /** A cylinder uses `halfWidth` as its radius (and `halfDepth` equals it). */
  shape: "cylinder" | "cuboid";
  /** Height of the collider and of the grey-box stand-in, in m. */
  height: number;
}

function cylinder(
  id: string,
  kind: DecorKind,
  area: FurnitureBox["area"],
  x: number,
  z: number,
  radius: number,
  height: number,
): DecorItem {
  return {
    id,
    kind,
    shape: "cylinder",
    x,
    z,
    rotY: 0,
    halfWidth: radius,
    halfDepth: radius,
    height,
    area,
  };
}

function cuboid(
  id: string,
  kind: DecorKind,
  area: FurnitureBox["area"],
  x: number,
  z: number,
  halfWidth: number,
  halfDepth: number,
  height: number,
  rotY = 0,
): DecorItem {
  return { id, kind, shape: "cuboid", x, z, rotY, halfWidth, halfDepth, height, area };
}

/** The tree collider is the trunk only. The model's crown is out of reach above the player. */
export const TREE_TRUNK_RADIUS = 0.35;
export const LANTERN_POST_RADIUS = 0.15;

export const DECOR: readonly DecorItem[] = [
  // Courtyard: a fountain off the spawn area, trees, lanterns by the church doorway, planters.
  cylinder("decor:fountain-courtyard", "fountain", "courtyard", 8, 6, 1.4, 0.9),
  cylinder("decor:tree-courtyard-1", "tree", "courtyard", -10, -8, TREE_TRUNK_RADIUS, 3.2),
  cylinder("decor:tree-courtyard-2", "tree", "courtyard", 11, -8, TREE_TRUNK_RADIUS, 3.2),
  cylinder("decor:tree-courtyard-3", "tree", "courtyard", 12, 11, TREE_TRUNK_RADIUS, 3.2),
  cylinder(
    "decor:lantern-courtyard-1",
    "lantern",
    "courtyard",
    -3,
    -14.3,
    LANTERN_POST_RADIUS,
    2.2,
  ),
  cylinder("decor:lantern-courtyard-2", "lantern", "courtyard", 3, -14.3, LANTERN_POST_RADIUS, 2.2),
  cuboid("decor:planter-courtyard-1", "planter", "courtyard", -6.5, -13.8, 0.5, 0.4, 0.6),
  cuboid("decor:planter-courtyard-2", "planter", "courtyard", 8.5, -13.8, 0.5, 0.4, 0.6),
  // Garden: trees in the corners, flower beds either side of the middle, lanterns at the door.
  cylinder("decor:tree-garden-1", "tree", "garden", -14, 20, TREE_TRUNK_RADIUS, 3.2),
  cylinder("decor:tree-garden-2", "tree", "garden", 14, 20, TREE_TRUNK_RADIUS, 3.2),
  cylinder("decor:tree-garden-3", "tree", "garden", -14, 40, TREE_TRUNK_RADIUS, 3.2),
  cylinder("decor:tree-garden-4", "tree", "garden", 14, 40, TREE_TRUNK_RADIUS, 3.2),
  cylinder("decor:tree-garden-5", "tree", "garden", 0, 41, TREE_TRUNK_RADIUS, 3.2),
  cuboid("decor:flower-bed-garden-1", "flower-bed", "garden", -5, 30, 2, 0.8, 0.35),
  cuboid("decor:flower-bed-garden-2", "flower-bed", "garden", 5, 30, 2, 0.8, 0.35),
  cylinder("decor:lantern-garden-1", "lantern", "garden", -4, 17, LANTERN_POST_RADIUS, 2.2),
  cylinder("decor:lantern-garden-2", "lantern", "garden", 4, 17, LANTERN_POST_RADIUS, 2.2),
  // Nave: a plain altar table at the north end (plan 2.2), beyond the last pew row. Nothing on it.
  cuboid("decor:altar-nave", "altar", "nave", 0, -51, 1.4, 0.6, 0.95),
];

export const DECOR_KIND_LABELS: Record<DecorKind, string> = {
  fountain: "Fountain",
  tree: "Tree",
  lantern: "Lantern",
  planter: "Planter",
  "flower-bed": "Flower bed",
  altar: "Altar table",
};
