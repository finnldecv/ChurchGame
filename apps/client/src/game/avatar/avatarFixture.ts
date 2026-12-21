import {
  AnimationClip,
  Bone,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  MeshStandardMaterial,
  Skeleton,
  SkinnedMesh,
  Uint16BufferAttribute,
} from "three";
import { PLAYER_HEIGHT } from "@church/shared";
import { CLIP_NAMES } from "./avatarClips";
import { OUTFIT_MASK_ATTRIBUTE, OUTFIT_MESH_NAMES } from "./outfitMaterial";

// A tiny avatar made in code for tests (Spec 31, 32): a body mesh and one mesh per outfit style on
// one two-bone skeleton and one material, and one empty clip per contract name. Not a shipped asset, never written to `public/assets/`.

export interface FixtureAvatar {
  scene: Group;
  animations: AnimationClip[];
}

export interface FixtureOptions {
  /** Clip names to leave out, to test a model that breaks the contract. */
  omitClips?: readonly string[];
  /** Length of each clip in seconds. Default 1. */
  clipSeconds?: number;
  /** Outfit mesh names to leave out. */
  omitStyles?: readonly string[];
  /** Leave the outfit mask attribute off the outfit meshes. */
  omitMask?: boolean;
}

export function buildFixtureAvatar(options: FixtureOptions = {}): FixtureAvatar {
  const root = new Bone();
  root.name = "root";
  const head = new Bone();
  head.name = "head";
  head.position.y = PLAYER_HEIGHT;
  root.add(head);

  const material = new MeshStandardMaterial();
  const skeleton = new Skeleton([root, head]);
  const scene = new Group();
  scene.add(root);

  const makeMesh = (name: string, mask: number | null) => {
    const geometry = new BufferGeometry();
    geometry.setAttribute(
      "position",
      new Float32BufferAttribute([-0.2, 0, 0, 0.2, 0, 0, 0, PLAYER_HEIGHT, 0], 3),
    );
    geometry.setAttribute(
      "skinIndex",
      new Uint16BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0], 4),
    );
    geometry.setAttribute(
      "skinWeight",
      new Float32BufferAttribute([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], 4),
    );
    if (mask !== null) {
      geometry.setAttribute(
        OUTFIT_MASK_ATTRIBUTE,
        new Float32BufferAttribute([mask, mask, mask], 1),
      );
    }
    geometry.setIndex([0, 1, 2]);
    const mesh = new SkinnedMesh(geometry, material);
    mesh.name = name;
    mesh.bind(skeleton);
    scene.add(mesh);
  };
  makeMesh("avatar-body", 0);
  const omitStyles = new Set(options.omitStyles ?? []);
  for (const name of OUTFIT_MESH_NAMES) {
    if (!omitStyles.has(name)) makeMesh(name, options.omitMask ? null : 1);
  }

  const omit = new Set(options.omitClips ?? []);
  const seconds = options.clipSeconds ?? 1;
  const animations = CLIP_NAMES.filter((name) => !omit.has(name)).map(
    (name) => new AnimationClip(name, seconds, []),
  );
  return { scene, animations };
}
