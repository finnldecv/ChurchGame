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

// A tiny avatar made in code for tests (Spec 31): one skinned mesh on a two-bone skeleton and one
// empty clip per contract name. Not a shipped asset, never written to `public/assets/`.

export interface FixtureAvatar {
  scene: Group;
  animations: AnimationClip[];
}

export interface FixtureOptions {
  /** Clip names to leave out, to test a model that breaks the contract. */
  omitClips?: readonly string[];
  /** Length of each clip in seconds. Default 1. */
  clipSeconds?: number;
}

export function buildFixtureAvatar(options: FixtureOptions = {}): FixtureAvatar {
  const root = new Bone();
  root.name = "root";
  const head = new Bone();
  head.name = "head";
  head.position.y = PLAYER_HEIGHT;
  root.add(head);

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
  geometry.setIndex([0, 1, 2]);

  const mesh = new SkinnedMesh(geometry, new MeshStandardMaterial());
  mesh.name = "avatar-body";
  mesh.add(root);
  mesh.bind(new Skeleton([root, head]));

  const scene = new Group();
  scene.add(mesh);

  const omit = new Set(options.omitClips ?? []);
  const seconds = options.clipSeconds ?? 1;
  const animations = CLIP_NAMES.filter((name) => !omit.has(name)).map(
    (name) => new AnimationClip(name, seconds, []),
  );
  return { scene, animations };
}
