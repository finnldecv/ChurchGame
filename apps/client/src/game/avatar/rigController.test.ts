import type { SkinnedMesh } from "three";
import { Group } from "three";
import { describe, expect, it } from "vitest";
import { EMOTE_DURATION_SECONDS } from "@church/shared";
import { buildFixtureAvatar } from "./avatarFixture";
import { RigController, createRigInput } from "./rigController";
import { checkAvatarScene } from "./avatarContract";

function rig(clipSeconds = 1) {
  const { scene, animations } = buildFixtureAvatar({ clipSeconds });
  return new RigController(scene, animations);
}

describe("RigController", () => {
  it("clones the model once: the clone has its own skeleton, the geometry is shared", () => {
    const { scene, animations } = buildFixtureAvatar();
    const a = new RigController(scene, animations);
    const b = new RigController(scene, animations);
    const meshOf = (c: RigController) => {
      return c.root.getObjectByName("avatar-body") as SkinnedMesh;
    };
    const original = scene.getObjectByName("avatar-body") as SkinnedMesh;
    expect(meshOf(a).skeleton).not.toBe(meshOf(b).skeleton);
    expect(meshOf(a).skeleton).not.toBe(original.skeleton);
    expect(meshOf(a).geometry).toBe(original.geometry);
    // The material is a per-avatar clone (its own outfit color, Spec 32); the textures are shared.
    expect(meshOf(a).material).not.toBe(original.material);
    expect(meshOf(a).material).not.toBe(meshOf(b).material);
  });

  it("starts the first clip at once, with no fade", () => {
    const controller = rig();
    const input = createRigInput();
    controller.apply(input);
    expect(controller.playing).toBe("idle");
    expect(controller.actionFor("idle")!.getEffectiveWeight()).toBe(1);
  });

  it("keeps the clip while the state does not change", () => {
    const controller = rig();
    const input = createRigInput();
    controller.apply(input);
    const action = controller.actionFor("idle")!;
    controller.update(0.5);
    controller.apply(input);
    expect(action.time).toBeCloseTo(0.5);
  });

  it("cross-fades to the new clip over 0.2 s, and walk to run over 0.1 s", () => {
    const controller = rig();
    const input = createRigInput();
    controller.apply(input);
    input.anim = "walk";
    controller.apply(input);
    expect(controller.playing).toBe("walk");
    controller.update(0.1);
    const idle = controller.actionFor("idle")!;
    const walk = controller.actionFor("walk")!;
    expect(walk.getEffectiveWeight()).toBeCloseTo(0.5, 1);
    expect(idle.getEffectiveWeight()).toBeCloseTo(0.5, 1);
    controller.update(0.2);
    expect(walk.getEffectiveWeight()).toBe(1);
    expect(idle.getEffectiveWeight()).toBe(0);

    input.anim = "run";
    controller.apply(input);
    controller.update(0.05);
    expect(controller.actionFor("run")!.getEffectiveWeight()).toBeCloseTo(0.5, 1);
    controller.update(0.1);
    expect(controller.actionFor("run")!.getEffectiveWeight()).toBe(1);
  });

  it("plays wave once, time-scaled to the server's duration, and holds the last frame", () => {
    const controller = rig(1.25);
    const input = createRigInput();
    input.emote = "wave";
    controller.apply(input);
    const wave = controller.actionFor("wave")!;
    expect(wave.timeScale).toBeCloseTo(1.25 / EMOTE_DURATION_SECONDS.wave!);
    controller.update(EMOTE_DURATION_SECONDS.wave! + 1);
    expect(wave.time).toBeCloseTo(1.25);
    expect(wave.isRunning() || wave.paused || wave.clampWhenFinished).toBe(true);
    expect(controller.playing).toBe("wave");
  });

  it("starts a late joiner's emote part-way through", () => {
    const controller = rig(2);
    const input = createRigInput();
    input.emote = "bow";
    input.emoteElapsedSeconds = EMOTE_DURATION_SECONDS.bow! / 2;
    controller.apply(input);
    expect(controller.actionFor("bow")!.time).toBeCloseTo(1);
  });

  it("restarts a one-shot clip from its start each time it begins", () => {
    const controller = rig(2);
    const input = createRigInput();
    input.emote = "wave";
    controller.apply(input);
    controller.update(1);
    input.emote = "";
    controller.apply(input);
    input.emote = "wave";
    controller.apply(input);
    expect(controller.actionFor("wave")!.time).toBe(0);
  });

  it("seated plays sit whatever the animation says", () => {
    const controller = rig();
    const input = createRigInput();
    input.anim = "run";
    input.emote = "wave";
    input.seated = true;
    controller.apply(input);
    expect(controller.playing).toBe("sit");
  });

  it("reset forgets the clip so a pooled rig starts the new player's clip without a fade", () => {
    const controller = rig();
    const input = createRigInput();
    input.anim = "run";
    controller.apply(input);
    controller.reset();
    expect(controller.playing).toBeNull();
    input.anim = "idle";
    controller.apply(input);
    expect(controller.actionFor("idle")!.getEffectiveWeight()).toBe(1);
    expect(controller.actionFor("run")!.isRunning()).toBe(false);
  });

  it("falls back to idle when a model lacks a clip", () => {
    const { scene, animations } = buildFixtureAvatar({ omitClips: ["wave"] });
    const controller = new RigController(scene, animations);
    const input = createRigInput();
    input.emote = "wave";
    controller.apply(input);
    expect(controller.playing).toBe("wave");
    expect(controller.actionFor("idle")!.isRunning()).toBe(true);
  });

  it("dispose frees the clone from its parent", () => {
    const { scene, animations } = buildFixtureAvatar();
    const controller = new RigController(scene, animations);
    scene.add(controller.root);
    controller.dispose();
    expect(controller.root.parent).toBeNull();
  });
});

describe("checkAvatarScene", () => {
  it("accepts the fixture", () => {
    const { scene, animations } = buildFixtureAvatar();
    expect(checkAvatarScene(scene, animations)).toEqual([]);
  });

  it("names the missing clips", () => {
    const { scene, animations } = buildFixtureAvatar({ omitClips: ["kneel", "bow"] });
    expect(checkAvatarScene(scene, animations)).toEqual(["missing animation clips: kneel, bow"]);
  });

  it("refuses a scene with no skinned mesh", () => {
    const { animations } = buildFixtureAvatar();
    const problems = checkAvatarScene(new Group(), animations);
    expect(problems.join()).toContain("missing outfit meshes");
  });
});
