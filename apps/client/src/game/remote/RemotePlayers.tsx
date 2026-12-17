import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import { Matrix4, Object3D, type InstancedMesh } from "three";
import {
  INTERPOLATION_DELAY_MS,
  MAX_PLAYERS_PER_ROOM,
  PLAYER_HEIGHT,
  PLAYER_RADIUS,
} from "@church/shared";
import { forEachRemotePose, remoteClock, type RemoteView } from "../../net/remotePlayers";
import { useHiddenPlayersStore } from "../../stores/hiddenPlayersStore";
import { HAND_SIZE, computeAvatarPose, createAvatarPose } from "../avatar/avatarPose";
import { AVATAR_BODY_COLOR, AVATAR_NOSE_COLOR, NOSE_SIZE } from "../avatar/avatarLook";
import { useGraphicsSettings } from "../useGraphicsSettings";

const CAPACITY = MAX_PLAYERS_PER_ROOM - 1;
const CYLINDER_LENGTH = PLAYER_HEIGHT - 2 * PLAYER_RADIUS;

// Scratch values and the per-frame context for the visit callback, all reused (module level so
// the frame loop allocates nothing).
const dummy = new Object3D();
dummy.rotation.order = "YXZ"; // yaw first, then lean about the avatar's own X axis
const noseOffset = new Matrix4().makeTranslation(0, PLAYER_HEIGHT / 4, PLAYER_RADIUS);
const noseMatrix = new Matrix4();
const handMatrix = new Matrix4();
const pose = createAvatarPose();
const state = {
  count: 0,
  handCount: 0,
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
  computeAvatarPose(remote.anim, state.time, pose, remote.emote, emoteSeconds);
  // The pose is the feet position; the capsule is centered on the body origin.
  dummy.position.set(remote.x, remote.y + PLAYER_HEIGHT / 2 + pose.y, remote.z);
  dummy.rotation.set(pose.leanX, remote.rotY, pose.rollZ);
  dummy.updateMatrix();
  body.setMatrixAt(state.count, dummy.matrix);
  noseMatrix.multiplyMatrices(dummy.matrix, noseOffset);
  nose.setMatrixAt(state.count, noseMatrix);
  if (pose.handShown && state.handCount < CAPACITY) {
    handMatrix.makeTranslation(pose.handX, pose.handY, pose.handZ);
    noseMatrix.multiplyMatrices(dummy.matrix, handMatrix);
    hand.setMatrixAt(state.handCount, noseMatrix);
    state.handCount += 1;
  }
  state.count += 1;
}

/**
 * Every other player, drawn as instanced meshes (body, nose, and the hand box emotes use):
 * three draw calls at most however many players there are, two when nobody is emoting. Matrices are written in one frame loop from poses sampled
 * `INTERPOLATION_DELAY_MS` in the past. Remote avatars have no colliders.
 */
export function RemotePlayers() {
  const { shadowMapSize, drawDistance } = useGraphicsSettings();
  const bodies = useRef<InstancedMesh>(null);
  const noses = useRef<InstancedMesh>(null);
  const hands = useRef<InstancedMesh>(null);

  useFrame(({ clock, camera }) => {
    const body = bodies.current;
    const nose = noses.current;
    const hand = hands.current;
    if (!body || !nose || !hand) return;
    state.count = 0;
    state.handCount = 0;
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
  });

  const castShadow = shadowMapSize > 0;
  return (
    <>
      <instancedMesh
        ref={bodies}
        args={[undefined, undefined, CAPACITY]}
        count={0}
        castShadow={castShadow}
        frustumCulled={false}
      >
        <capsuleGeometry args={[PLAYER_RADIUS, CYLINDER_LENGTH, 4, 12]} />
        <meshStandardMaterial color={AVATAR_BODY_COLOR} />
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
        <meshStandardMaterial color={AVATAR_BODY_COLOR} />
      </instancedMesh>
    </>
  );
}
