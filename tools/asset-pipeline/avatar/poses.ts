import { Quaternion, Vector3 } from "three";

// The clips the pack does not have (Spec 48): `pray` and `kneel`, posed here. A pose names the
// direction a bone points (to its child joint) in model space: +Y up, +Z forward, +X the avatar's
// left. Bones it does not name stay as in the rest pose, relative to their parent.

export interface RestBone {
  name: string;
  parent: string | null;
  /** World position and rotation in the rest pose, in the mannequin's own units. */
  position: readonly number[];
  rotation: readonly number[];
  /** Translation from the parent. */
  translation: readonly number[];
}

interface Pose {
  /** Bone name to the direction it should point. `.l` entries are mirrored to `.r`. */
  aim: Record<string, [number, number, number]>;
  /** Forward pitch in degrees, added to everything above the bone. */
  pitch: Record<string, number>;
  /** How far the hips move down. */
  drop: number;
}

const CHILD: Record<string, string> = {
  upperarm: "lowerarm",
  lowerarm: "wrist",
  upperleg: "lowerleg",
  lowerleg: "foot",
  foot: "toes",
};

/** Upper arms by the sides, forearms up and inward: the hands meet in front of the chest. */
const HANDS_TOGETHER: Pose["aim"] = {
  "upperarm.l": [0.37, -0.89, 0.27],
  "lowerarm.l": [-0.6, 0.31, 0.74],
};

/** Upright on both knees: thighs down and a little forward, shins and feet back along the floor. */
const ON_KNEES: Pose["aim"] = {
  ...HANDS_TOGETHER,
  "upperleg.l": [0, -1, 0.3],
  "lowerleg.l": [0, -0.1, -1],
  "foot.l": [0, -0.1, -1],
};

/** A slow breath: the middle frame bows a little more, the last one equals the first. */
const breathe = (aim: Pose["aim"], drop: number, head: number): Pose[] =>
  [0, 1, 0].map((breath) => ({
    aim,
    drop,
    pitch: { spine: 2 * breath, head: head + 3 * breath },
  }));

export const POSED_CLIPS: Record<"pray" | "kneel", { times: number[]; frames: Pose[] }> = {
  pray: { times: [0, 1.5, 3], frames: breathe(HANDS_TOGETHER, 0, 14) },
  kneel: { times: [0, 1.5, 3], frames: breathe(ON_KNEES, 0.21, 10) },
};

const X = new Vector3(1, 0, 0);

/** The local rotation of every bone for one pose. `bones` must list parents before children. */
export function solvePose(bones: readonly RestBone[], pose: Pose): Map<string, Quaternion> {
  const rest = new Map(bones.map((bone) => [bone.name, bone]));
  const world = new Map<string, Quaternion>();
  const pitched = new Map<string, number>();
  const local = new Map<string, Quaternion>();

  for (const bone of bones) {
    const [base, side] = bone.name.split(".") as [string, string?];
    const parent = bone.parent === null ? undefined : rest.get(bone.parent);
    const parentWorld = parent ? world.get(parent.name)! : new Quaternion();
    const restWorld = new Quaternion().fromArray(bone.rotation);
    const restLocal = parent
      ? new Quaternion().fromArray(parent.rotation).invert().multiply(restWorld)
      : restWorld.clone();

    const pitch = (parent ? pitched.get(parent.name)! : 0) + (pose.pitch[bone.name] ?? 0);
    pitched.set(bone.name, pitch);

    const aim = pose.aim[`${base}.l`];
    let turned: Quaternion;
    if (aim && side) {
      const child = rest.get(`${CHILD[base]}.${side}`)!;
      const from = new Vector3()
        .fromArray(child.position)
        .sub(new Vector3().fromArray(bone.position))
        .normalize();
      const to = new Vector3(side === "r" ? -aim[0] : aim[0], aim[1], aim[2]).normalize();
      turned = new Quaternion().setFromUnitVectors(from, to).multiply(restWorld);
    } else if (pose.pitch[bone.name]) {
      turned = new Quaternion().setFromAxisAngle(X, (pitch * Math.PI) / 180).multiply(restWorld);
    } else {
      turned = parentWorld.clone().multiply(restLocal);
    }
    world.set(bone.name, turned);
    local.set(bone.name, parentWorld.clone().invert().multiply(turned));
  }
  return local;
}
