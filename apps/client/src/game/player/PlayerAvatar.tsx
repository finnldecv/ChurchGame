import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group } from "three";
import { PLAYER_HEIGHT, PLAYER_RADIUS } from "@church/shared";
import { usePlayerStore } from "../../stores/playerStore";
import { AVATAR_BODY_COLOR, AVATAR_NOSE_COLOR, NOSE_SIZE } from "../avatar/avatarLook";
import { computeAvatarPose, type AvatarPose } from "../avatar/avatarPose";

const CYLINDER_LENGTH = PLAYER_HEIGHT - 2 * PLAYER_RADIUS;
// Reused every frame: no allocation in the loop.
const pose: AvatarPose = { y: 0, leanX: 0 };

// ecctrl turns the body so its local +Z points along the movement direction.
export function PlayerAvatar() {
  const group = useRef<Group>(null);

  useFrame(({ clock }) => {
    const node = group.current;
    if (!node) return;
    computeAvatarPose(usePlayerStore.getState().animation, clock.elapsedTime, pose);
    node.position.y = pose.y;
    node.rotation.x = pose.leanX;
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
    </group>
  );
}
