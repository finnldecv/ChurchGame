import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group, Mesh } from "three";
import { PLAYER_HEIGHT, PLAYER_RADIUS } from "@church/shared";
import { usePlayerStore } from "../../stores/playerStore";
import { AVATAR_BODY_COLOR, AVATAR_NOSE_COLOR, NOSE_SIZE } from "../avatar/avatarLook";
import { HAND_SIZE, computeAvatarPose, createAvatarPose } from "../avatar/avatarPose";

const CYLINDER_LENGTH = PLAYER_HEIGHT - 2 * PLAYER_RADIUS;
// Reused every frame: no allocation in the loop.
const pose = createAvatarPose();

// ecctrl turns the body so its local +Z points along the movement direction.
export function PlayerAvatar() {
  const group = useRef<Group>(null);
  const hand = useRef<Mesh>(null);
  // The emote last seen and the clock time it first appeared, for the pose's own timeline.
  const seen = useRef({ emote: "" as string, since: 0 });

  useFrame(({ clock }) => {
    const node = group.current;
    if (!node) return;
    const { animation, emote } = usePlayerStore.getState();
    if (seen.current.emote !== emote) {
      seen.current.emote = emote;
      seen.current.since = clock.elapsedTime;
    }
    computeAvatarPose(
      animation,
      clock.elapsedTime,
      pose,
      emote,
      clock.elapsedTime - seen.current.since,
    );
    node.position.y = pose.y;
    node.rotation.x = pose.leanX;
    node.rotation.z = pose.rollZ;
    const handNode = hand.current;
    if (handNode) {
      handNode.visible = pose.handShown;
      handNode.position.set(pose.handX, pose.handY, pose.handZ);
    }
  });

  return (
    <group ref={group}>
      <mesh castShadow>
        <capsuleGeometry args={[PLAYER_RADIUS, CYLINDER_LENGTH, 4, 12]} />
        <meshStandardMaterial color={AVATAR_BODY_COLOR} />
      </mesh>
      <mesh castShadow position={[0, PLAYER_HEIGHT / 4, PLAYER_RADIUS]}>
        <boxGeometry args={[NOSE_SIZE, NOSE_SIZE, NOSE_SIZE]} />
        <meshStandardMaterial color={AVATAR_NOSE_COLOR} />
      </mesh>
      <mesh ref={hand} castShadow visible={false}>
        <boxGeometry args={[HAND_SIZE, HAND_SIZE, HAND_SIZE]} />
        <meshStandardMaterial color={AVATAR_BODY_COLOR} />
      </mesh>
    </group>
  );
}
