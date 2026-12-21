import {
  AnimationClip,
  AnimationMixer,
  LoopOnce,
  LoopRepeat,
  SkinnedMesh,
  type AnimationAction,
  type Object3D,
} from "three";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import type { AnimationName, EmoteName } from "@church/shared";
import {
  CLIP_NAMES,
  fadeSeconds,
  isOneShot,
  startTimeFor,
  timeScaleFor,
  type ClipName,
} from "./avatarClips";
import { clipFor } from "./clipFor";
import { OutfitLook } from "./outfitMaterial";

/** What the rig needs each frame. Filled by the owner into one reused object. */
export interface RigInput {
  anim: AnimationName;
  emote: EmoteName | "";
  seated: boolean;
  /** Seconds since the current emote began (a late joiner's emote is already running). */
  emoteElapsedSeconds: number;
}

export function createRigInput(): RigInput {
  return { anim: "idle", emote: "", seated: false, emoteElapsedSeconds: 0 };
}

/**
 * One rigged avatar's animation: a clone of the model, its mixer and one action per clip.
 * `apply` compares the clip the state asks for with the one playing and cross-fades only on a
 * change; `update` advances the mixer. Neither allocates in the steady state.
 */
export class RigController {
  readonly root: Object3D;
  /** This rig's own material clone, color and shown style mesh (Spec 32). */
  readonly look: OutfitLook;
  private readonly mixer: AnimationMixer;
  private readonly actions = new Map<ClipName, AnimationAction>();
  private current: ClipName | null = null;

  constructor(scene: Object3D, animations: readonly AnimationClip[]) {
    this.root = cloneSkinned(scene);
    this.look = new OutfitLook(this.root);
    this.mixer = new AnimationMixer(this.root);
    for (const name of CLIP_NAMES) {
      const clip = AnimationClip.findByName(animations as AnimationClip[], name);
      if (clip) this.actions.set(name, this.mixer.clipAction(clip));
    }
  }

  /** The clip playing now, or null before the first `apply` (and after `reset`). */
  get playing(): ClipName | null {
    return this.current;
  }

  /** The action of a clip, for tests. */
  actionFor(name: ClipName): AnimationAction | undefined {
    return this.actions.get(name);
  }

  /** Starts the clip the input asks for, with a cross-fade, if it is not already the one playing. */
  apply(input: RigInput): void {
    const wanted = clipFor(input);
    if (wanted === this.current) return;
    const next = this.actions.get(wanted) ?? this.actions.get("idle");
    if (!next) return;
    const previous = this.current ? this.actions.get(this.current) : undefined;
    const fade = fadeSeconds(this.current, wanted);
    const duration = next.getClip().duration;

    const oneShot = isOneShot(wanted);
    next.reset();
    next.setLoop(oneShot ? LoopOnce : LoopRepeat, Infinity);
    next.clampWhenFinished = true;
    next.timeScale = timeScaleFor(wanted, duration);
    next.time = startTimeFor(wanted, duration, input.emoteElapsedSeconds);
    next.play();
    if (previous && previous !== next && fade > 0) next.crossFadeFrom(previous, fade, false);
    else previous?.stop();
    this.current = wanted;
  }

  update(deltaSeconds: number): void {
    this.mixer.update(deltaSeconds);
  }

  /** Forgets the clip, so the next `apply` starts the right one at once, without a fade (a pooled rig given to a new player). */
  reset(): void {
    this.mixer.stopAllAction();
    this.current = null;
  }

  /** Frees the mixer and the clone's skeleton. The model's geometry and material are shared: never freed here. */
  dispose(): void {
    this.look.dispose();
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.root);
    this.root.traverse((object) => {
      if (object instanceof SkinnedMesh) object.skeleton.dispose();
    });
    this.root.removeFromParent();
  }
}
