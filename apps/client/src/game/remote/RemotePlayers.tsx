import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useRef } from "react";
import { Color, Matrix4, Object3D, type InstancedMesh } from "three";
import {
  INTERPOLATION_DELAY_MS,
  MAX_PLAYERS_PER_ROOM,
  OUTFIT_COLORS,
  PLAYER_HEIGHT,
  PLAYER_RADIUS,
} from "@church/shared";
import { forEachRemotePose, remoteClock, type RemoteView } from "../../net/remotePlayers";
import { useHiddenPlayersStore } from "../../stores/hiddenPlayersStore";
import { HAND_SIZE, computeAvatarPose, createAvatarPose } from "../avatar/avatarPose";
import {
  AVATAR_NOSE_COLOR,
  AVATAR_SKIN_COLOR,
  NOSE_SIZE,
  colorIndexFor,
  feetOffsetY,
  scaleFor,
} from "../avatar/avatarLook";
import { ModelSlot } from "../assets/ModelSlot";
import { AVATAR_ASSET_NAME } from "../assets/assetNames";
import { useGraphicsSettings } from "../useGraphicsSettings";
import { RemoteRigs } from "./RemoteRigs";
import { riggedIds } from "./riggedIds";

const CAPACITY = MAX_PLAYERS_PER_ROOM - 1;
const CYLINDER_LENGTH = PLAYER_HEIGHT - 2 * PLAYER_RADIUS;

// Scratch values and the per-frame context for the visit callback, all reused (module level so
// the frame loop allocates nothing).
const dummy = new Object3D();
dummy.rotation.order = "YXZ"; // yaw first, then lean about the avatar's own X axis
const noseOffset = new Matrix4().makeTranslation(0, PLAYER_HEIGHT / 4, PLAYER_RADIUS);
const noseMatrix = new Matrix4();
const bodyMatrix = new Matrix4();
const scaleMatrix = new Matrix4();
// One Color per palette entry, built once. Instance colors are copied from these.
const PALETTE = OUTFIT_COLORS.map((color) => new Color(color.hex));
// The palette index each body slot currently shows (-1: none yet). A slot is rewritten only when
// its player changes, so the color buffer is uploaded on joins and leaves, not every frame.
const slotColors = new Int8Array(CAPACITY).fill(-1);
const handMatrix = new Matrix4();
const pose = createAvatarPose();
const state = {
  count: 0,
  handCount: 0,
  colorsChanged: false,
  time: 0,
  nowMs: 0,
  cameraX: 0,
  cameraY: 0,
  cameraZ: 0,
  maxDistanceSquared: 0,
  hidden: new Set<string>() as ReadonlySet<string>,
  bodies: null as InstancedMesh | null,
  noses: null as InstancedMesh | null,
  hands: null as InstancedMesh | null,
};

function visit(id: string, remote: RemoteView): void {
  // Blocked in either direction: not drawn (interpolation keeps running, so unblocking is seamless).
  if (state.hidden.has(id)) return;
  // Drawn as a rig by `RemoteRigs` (the nearest few): not as a capsule too.
  if (riggedIds.has(id)) return;
  const body = state.bodies;
  const nose = state.noses;
  const hand = state.hands;
  if (!body || !nose || !hand || state.count >= CAPACITY) return;
  const dx = remote.x - state.cameraX;
  const dy = remote.y - state.cameraY;
  const dz = remote.z - state.cameraZ;
  // Beyond the draw distance the avatar would be fogged out or clipped: skip it.
  if (dx * dx + dy * dy + dz * dz > state.maxDistanceSquared) return;
  // The emote clock is real time, not delayed like the position: emote changes are rare events.
  const emoteSeconds = (state.nowMs - remote.emoteSince) / 1000;
  computeAvatarPose(remote.anim, state.time, pose, remote.emote, emoteSeconds, remote.seated);
  // The pose is the feet position; the unscaled capsule is centered on the body origin. The look
  // only stretches the drawn body around the feet: the hand, the lean and the collider are unscaled.
  dummy.position.set(remote.x, remote.y + PLAYER_HEIGHT / 2 + pose.y, remote.z);
  dummy.rotation.set(pose.leanX, remote.rotY, pose.rollZ);
  // Seated: the whole body is squashed around the feet (`pose.y` already moved the center down).
  dummy.scale.set(1, pose.scaleY, 1);
  dummy.updateMatrix();
  const scale = scaleFor(remote.bodyPreset);
  scaleMatrix.makeScale(scale.width, scale.height, scale.width);
  scaleMatrix.setPosition(0, feetOffsetY(scale.height), 0);
  bodyMatrix.multiplyMatrices(dummy.matrix, scaleMatrix);
  body.setMatrixAt(state.count, bodyMatrix);
  noseMatrix.multiplyMatrices(bodyMatrix, noseOffset);
  nose.setMatrixAt(state.count, noseMatrix);
  const colorIndex = colorIndexFor(remote.outfitColor);
  if (slotColors[state.count] !== colorIndex) {
    slotColors[state.count] = colorIndex;
    body.setColorAt(state.count, PALETTE[colorIndex]!);
    state.colorsChanged = true;
  }
  if (pose.handShown && state.handCount < CAPACITY) {
    handMatrix.makeTranslation(pose.handX, pose.handY, pose.handZ);
    noseMatrix.multiplyMatrices(dummy.matrix, handMatrix);
    hand.setMatrixAt(state.handCount, noseMatrix);
    state.handCount += 1;
  }
  state.count += 1;
}

/**
 * Every other player. The nearest few are rigged models (`RemoteRigs`, Spec 31); everyone else is
 * drawn as instanced meshes (body, nose, and the hand box emotes use): three draw calls at most
 * however many players there are, two when nobody is emoting. Matrices are written in one frame
 * loop from poses sampled `INTERPOLATION_DELAY_MS` in the past. Remote avatars have no colliders.
 * Without the model every player is a capsule.
 */
export function RemotePlayers() {
  const { shadowMapSize, drawDistance } = useGraphicsSettings();
  const bodies = useRef<InstancedMesh>(null);
  const noses = useRef<InstancedMesh>(null);
  const hands = useRef<InstancedMesh>(null);

  // Create the color buffer up front, so the first player to appear does not trigger a shader
  // recompile in the middle of play.
  useLayoutEffect(() => {
    bodies.current?.setColorAt(0, PALETTE[0]!);
  }, []);

  useFrame(({ clock, camera }) => {
    const body = bodies.current;
    const nose = noses.current;
    const hand = hands.current;
    if (!body || !nose || !hand) return;
    state.count = 0;
    state.handCount = 0;
    state.colorsChanged = false;
    state.nowMs = remoteClock();
    state.time = clock.elapsedTime;
    state.cameraX = camera.position.x;
    state.cameraY = camera.position.y;
    state.cameraZ = camera.position.z;
    state.maxDistanceSquared = drawDistance * drawDistance;
    state.hidden = useHiddenPlayersStore.getState().ids;
    state.bodies = body;
    state.noses = nose;
    state.hands = hand;
    forEachRemotePose(remoteClock() - INTERPOLATION_DELAY_MS, visit);
    body.count = state.count;
    nose.count = state.count;
    hand.count = state.handCount;
    // Nobody showing a hand: not drawn at all, so no extra draw call.
    hand.visible = state.handCount > 0;
    hand.instanceMatrix.needsUpdate = true;
    body.instanceMatrix.needsUpdate = true;
    nose.instanceMatrix.needsUpdate = true;
    if (state.colorsChanged && body.instanceColor) body.instanceColor.needsUpdate = true;
  });

  const castShadow = shadowMapSize > 0;
  return (
    <>
      <ModelSlot name={AVATAR_ASSET_NAME} fallback={null}>
        {(model) => <RemoteRigs model={model} />}
      </ModelSlot>
      <instancedMesh
        ref={bodies}
        args={[undefined, undefined, CAPACITY]}
        count={0}
        castShadow={castShadow}
        frustumCulled={false}
      >
        <capsuleGeometry args={[PLAYER_RADIUS, CYLINDER_LENGTH, 4, 12]} />
        {/* White: the per-instance color is the outfit color. */}
        <meshStandardMaterial color="white" />
      </instancedMesh>
      <instancedMesh
        ref={noses}
        args={[undefined, undefined, CAPACITY]}
        count={0}
        castShadow={castShadow}
        frustumCulled={false}
      >
        <boxGeometry args={[NOSE_SIZE, NOSE_SIZE, NOSE_SIZE]} />
        <meshStandardMaterial color={AVATAR_NOSE_COLOR} />
      </instancedMesh>
      <instancedMesh
        ref={hands}
        args={[undefined, undefined, CAPACITY]}
        count={0}
        visible={false}
        castShadow={castShadow}
        frustumCulled={false}
      >
        <boxGeometry args={[HAND_SIZE, HAND_SIZE, HAND_SIZE]} />
        <meshStandardMaterial color={AVATAR_SKIN_COLOR} />
      </instancedMesh>
    </>
  );
}
