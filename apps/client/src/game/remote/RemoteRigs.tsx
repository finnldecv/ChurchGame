import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { Frustum, Group, Matrix4, Sphere } from "three";
import { INTERPOLATION_DELAY_MS, PLAYER_HEIGHT } from "@church/shared";
import { forEachRemotePose, remoteClock, sampleRemotePlayer } from "../../net/remotePlayers";
import type { RemoteView } from "../../net/remotePlayers";
import {
  RIGGED_AVATAR_COUNT,
  RIGGED_FAR_DISTANCE,
  RIGGED_FAR_UPDATE_HZ,
  RIGGED_HYSTERESIS,
  RIGGED_SELECT_INTERVAL_MS,
} from "../../settings/remoteSettings";
import { useHiddenPlayersStore } from "../../stores/hiddenPlayersStore";
import { useSettingsStore } from "../../stores/settingsStore";
import type { SlotModel } from "../assets/ModelSlot";
import { checkAvatarScene } from "../avatar/avatarContract";
import { SlotPool } from "../avatar/avatarPool";
import { scaleFor } from "../avatar/avatarLook";
import { selectRigged, type LodCandidate } from "../avatar/lodSelection";
import { RigController, createRigInput } from "../avatar/rigController";
import { useGraphicsSettings } from "../useGraphicsSettings";
import { riggedIds } from "./riggedIds";

/** One pooled rig: a holder that is moved to the player's feet, the model clone inside it. */
interface RigSlot {
  holder: Group;
  controller: RigController;
  /** Bounds for the "is it in view" test, reused. */
  sphere: Sphere;
  /** Time collected while a far rig skips its mixer update. */
  accumulated: number;
}

// Scratch values and the per-frame context for the slot visit, all reused: nothing is allocated in
// the frame loop.
const view: RemoteView = {
  x: 0,
  y: 0,
  z: 0,
  rotY: 0,
  anim: "idle",
  emote: "",
  emoteSince: 0,
  seated: false,
  bodyPreset: "",
  outfitColor: "",
  outfitStyle: "",
};
const input = createRigInput();
const frustum = new Frustum();
const projection = new Matrix4();
const FAR_DISTANCE_SQUARED = RIGGED_FAR_DISTANCE * RIGGED_FAR_DISTANCE;
const FAR_STEP_SECONDS = 1 / RIGGED_FAR_UPDATE_HZ;
const frame = {
  delta: 0,
  nowMs: 0,
  renderTime: 0,
  cameraX: 0,
  cameraY: 0,
  cameraZ: 0,
  hidden: new Set<string>() as ReadonlySet<string>,
};

function visitSlot(id: string, slot: RigSlot): void {
  const { holder, controller, sphere } = slot;
  if (frame.hidden.has(id) || !sampleRemotePlayer(id, frame.renderTime, view)) {
    holder.visible = false;
    return;
  }
  const scale = scaleFor(view.bodyPreset);
  holder.position.set(view.x, view.y, view.z);
  holder.rotation.y = view.rotY;
  holder.scale.set(scale.width, scale.height, scale.width);
  holder.visible = true;

  input.anim = view.anim;
  input.emote = view.emote;
  input.seated = view.seated;
  // The emote clock is real time, not delayed like the position (same as the capsule's pose).
  input.emoteElapsedSeconds = Math.max(0, (frame.nowMs - view.emoteSince) / 1000);
  controller.look.set(view.outfitStyle, view.outfitColor);
  controller.apply(input);

  // Out of view: the mixer is not advanced (the clip and the fade resume where they were).
  sphere.center.set(view.x, view.y + PLAYER_HEIGHT / 2, view.z);
  if (!frustum.intersectsSphere(sphere)) {
    slot.accumulated = 0;
    return;
  }
  const dx = view.x - frame.cameraX;
  const dy = view.y - frame.cameraY;
  const dz = view.z - frame.cameraZ;
  if (dx * dx + dy * dy + dz * dz > FAR_DISTANCE_SQUARED) {
    // Far rigs animate at 15 Hz: motion this small on screen does not show the difference.
    slot.accumulated += frame.delta;
    if (slot.accumulated < FAR_STEP_SECONDS) return;
    controller.update(slot.accumulated);
  } else {
    controller.update(frame.delta);
  }
  slot.accumulated = 0;
}

/**
 * The nearest remote players drawn as full rigs (Spec 31). A fixed pool of rigs (one clone, one
 * mixer each) is handed from player to player: the nearest N are chosen a few times a second
 * (a timer, not the frame loop), everyone else stays on the instanced capsule of `RemotePlayers`.
 * Mount it inside a `ModelSlot` for the avatar model, so it exists only while the model is loaded.
 */
export function RemoteRigs({ model }: { model: SlotModel }) {
  const { drawDistance } = useGraphicsSettings();
  const preset = useSettingsStore((state) => state.preset);
  const count = RIGGED_AVATAR_COUNT[preset];
  const getThree = useThree((state) => state.get);
  const container = useRef<Group>(null);
  const pool = useRef<SlotPool<RigSlot> | null>(null);

  // A model that breaks the contract throws here, so the model boundary warns once and every
  // remote player stays a capsule.
  useMemo(() => {
    const problems = checkAvatarScene(model.scene, model.animations);
    if (problems.length > 0) throw new Error(`avatar contract: ${problems.join("; ")}`);
  }, [model]);

  // One pool per model.
  useEffect(() => {
    const parent = container.current;
    if (!parent) return;
    const made = new SlotPool<RigSlot>(
      {
        create: () => {
          const controller = new RigController(model.scene, model.animations);
          const holder = new Group();
          holder.visible = false;
          holder.add(controller.root);
          parent.add(holder);
          return {
            holder,
            controller,
            sphere: new Sphere(undefined, PLAYER_HEIGHT),
            accumulated: 0,
          };
        },
        destroy: (slot) => {
          slot.controller.dispose();
          slot.holder.removeFromParent();
        },
        // A pooled rig starts the new player's clip at once, with no fade from the last player's.
        onAssign: (slot) => {
          slot.controller.reset();
          slot.accumulated = 0;
          slot.holder.visible = false;
        },
        onRelease: (slot) => {
          slot.holder.visible = false;
        },
      },
      RIGGED_AVATAR_COUNT[useSettingsStore.getState().preset],
    );
    pool.current = made;
    return () => {
      made.dispose();
      pool.current = null;
      riggedIds.clear();
    };
  }, [model]);

  // The selection timer. A new count (a preset change) resizes the pool and re-chooses at once.
  useEffect(() => {
    const candidates: LodCandidate[] = [];
    const maxDistanceSquared = drawDistance * drawDistance;
    const visit = (id: string, pose: RemoteView) => {
      const { position } = getThree().camera;
      const dx = pose.x - position.x;
      const dy = pose.y - position.y;
      const dz = pose.z - position.z;
      const distanceSquared = dx * dx + dy * dy + dz * dz;
      if (distanceSquared <= maxDistanceSquared) candidates.push({ id, distanceSquared });
    };
    const select = () => {
      const active = pool.current;
      if (!active) return;
      active.setCapacity(count);
      candidates.length = 0;
      forEachRemotePose(remoteClock() - INTERPOLATION_DELAY_MS, visit);
      const ids = selectRigged(candidates, {
        count,
        previous: riggedIds,
        hysteresis: RIGGED_HYSTERESIS,
        hidden: useHiddenPlayersStore.getState().ids,
      });
      active.assign(ids);
      riggedIds.clear();
      for (const id of ids) if (active.has(id)) riggedIds.add(id);
    };
    select();
    const timer = setInterval(select, RIGGED_SELECT_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [count, drawDistance, getThree, model]);

  useFrame(({ camera }, delta) => {
    const active = pool.current;
    if (!active || active.activeCount === 0) return;
    frame.delta = delta;
    frame.nowMs = remoteClock();
    frame.renderTime = frame.nowMs - INTERPOLATION_DELAY_MS;
    frame.cameraX = camera.position.x;
    frame.cameraY = camera.position.y;
    frame.cameraZ = camera.position.z;
    frame.hidden = useHiddenPlayersStore.getState().ids;
    projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projection);
    active.forEachActive(visitSlot);
  });

  return <group ref={container} />;
}
