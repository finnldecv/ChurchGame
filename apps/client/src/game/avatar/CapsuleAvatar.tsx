import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group, Mesh } from "three";
import { PLAYER_HEIGHT, PLAYER_RADIUS } from "@church/shared";
import {
  AVATAR_NOSE_COLOR,
  AVATAR_SKIN_COLOR,
  NOSE_SIZE,
  colorFor,
  feetOffsetY,
  scaleFor,
} from "./avatarLook";
import { HAND_SIZE, computeAvatarPose, createAvatarPose } from "./avatarPose";
import type { AvatarStateReader } from "./AvatarModel";
import { createRigInput } from "./rigController";

const CYLINDER_LENGTH = PLAYER_HEIGHT - 2 * PLAYER_RADIUS;

// Reused every frame: no allocation in the loop.
const pose = createAvatarPose();
const input = createRigInput();

interface CapsuleAvatarProps {
  bodyPreset: string;
  outfitColor: string;
  /** When given, the capsule is posed procedurally from this state (bob, lean, emote, seat). */
  read?: AvatarStateReader;
}

/**
 * The placeholder body of Specs 06 and 19: a capsule in the outfit color, a nose box showing the
 * facing direction (+Z) and a hand box for emotes. Its origin is the center of the unscaled body;
 * the preset stretches it around the feet, so the feet stay where the physics capsule's feet are.
 * This is the fallback when the rigged model is missing, and what shows while it downloads.
 */
export function CapsuleAvatar({ bodyPreset, outfitColor, read }: CapsuleAvatarProps) {
  const scale = scaleFor(bodyPreset);
  const group = useRef<Group>(null);
  const hand = useRef<Mesh>(null);

  useFrame(({ clock }) => {
    const node = group.current;
    if (!node || !read) return;
    read(input, clock.elapsedTime);
    computeAvatarPose(
      input.anim,
      clock.elapsedTime,
      pose,
      input.emote,
      input.emoteElapsedSeconds,
      input.seated,
    );
    node.position.y = pose.y;
    node.scale.y = pose.scaleY;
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
      <group
        position={[0, feetOffsetY(scale.height), 0]}
        scale={[scale.width, scale.height, scale.width]}
      >
        <mesh castShadow>
          <capsuleGeometry args={[PLAYER_RADIUS, CYLINDER_LENGTH, 4, 12]} />
          <meshStandardMaterial color={colorFor(outfitColor)} />
        </mesh>
        <mesh castShadow position={[0, PLAYER_HEIGHT / 4, PLAYER_RADIUS]}>
          <boxGeometry args={[NOSE_SIZE, NOSE_SIZE, NOSE_SIZE]} />
          <meshStandardMaterial color={AVATAR_NOSE_COLOR} />
        </mesh>
      </group>
      {read && (
        <mesh ref={hand} castShadow visible={false}>
          <boxGeometry args={[HAND_SIZE, HAND_SIZE, HAND_SIZE]} />
          <meshStandardMaterial color={AVATAR_SKIN_COLOR} />
        </mesh>
      )}
    </group>
  );
}
