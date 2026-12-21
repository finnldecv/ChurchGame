import { DECOR, type DecorItem, type DecorKind } from "@church/shared";
import type { GreyInstance } from "../interactables/GreyInstances";
import { DECOR_COLORS } from "./palette";

// Grey-box stand-ins and colliders for the shared decor layout (Spec 30). Pure data.

export interface DecorCollider {
  key: string;
  shape: "cylinder" | "cuboid";
  position: readonly [number, number, number];
  rotY: number;
  /** Cuboid: half extents. Cylinder: `[halfHeight, radius, radius]`. */
  halfExtents: readonly [number, number, number];
}

function partOf(item: DecorItem): GreyInstance {
  const width = item.halfWidth * 2;
  return {
    key: item.id,
    position: [item.x, item.height / 2, item.z],
    rotY: item.rotY,
    size: [width, item.height, item.halfDepth * 2],
    color: DECOR_COLORS[item.kind],
  };
}

export const DECOR_BOX_PARTS: readonly GreyInstance[] = DECOR.filter(
  (i) => i.shape === "cuboid",
).map(partOf);
export const DECOR_CYLINDER_PARTS: readonly GreyInstance[] = DECOR.filter(
  (i) => i.shape === "cylinder",
).map(partOf);

export function decorOfKind(kind: DecorKind): readonly DecorItem[] {
  return DECOR.filter((item) => item.kind === kind);
}

/** The grey-box parts of the decor kinds that have no model, split by shape. */
export function greyDecorParts(modelKinds: readonly DecorKind[]): {
  boxes: readonly GreyInstance[];
  cylinders: readonly GreyInstance[];
} {
  if (modelKinds.length === 0) return { boxes: DECOR_BOX_PARTS, cylinders: DECOR_CYLINDER_PARTS };
  const rest = DECOR.filter((item) => !modelKinds.includes(item.kind));
  return {
    boxes: rest.filter((i) => i.shape === "cuboid").map(partOf),
    cylinders: rest.filter((i) => i.shape === "cylinder").map(partOf),
  };
}

/** The grey-box parts of one kind (the fallback of its model slot). */
export function greyDecorOfKind(kind: DecorKind): {
  boxes: readonly GreyInstance[];
  cylinders: readonly GreyInstance[];
} {
  const items = decorOfKind(kind);
  return {
    boxes: items.filter((i) => i.shape === "cuboid").map(partOf),
    cylinders: items.filter((i) => i.shape === "cylinder").map(partOf),
  };
}

/** One collider per item: a cuboid or a cylinder, from the shared data. */
export const DECOR_COLLIDERS: readonly DecorCollider[] = DECOR.map((item) => ({
  key: item.id,
  shape: item.shape,
  position: [item.x, item.height / 2, item.z],
  rotY: item.rotY,
  halfExtents:
    item.shape === "cylinder"
      ? [item.height / 2, item.halfWidth, item.halfWidth]
      : [item.halfWidth, item.height / 2, item.halfDepth],
}));
