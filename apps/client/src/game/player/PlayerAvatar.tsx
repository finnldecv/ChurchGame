import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group } from "three";
import { PLAYER_HEIGHT, PLAYER_RADIUS, type AnimationName } from "@church/shared";
import { usePlayerStore } from "../../stores/playerStore";

interface MotionStyle {
  bobFrequency: number; // radians per second
  bobAmplitude: number; // meters
  lean: number; // radians, forward tilt
}

const MOTION: Record<AnimationName, MotionStyle> = {
  idle: { bobFrequency: 2, bobAmplitude: 0.01, lean: 0 },
  walk: { bobFrequency: 9, bobAmplitude: 0.03, lean: 0.08 },
  run: { bobFrequency: 14, bobAmplitude: 0.06, lean: 0.2 },
};

const CYLINDER_LENGTH = PLAYER_HEIGHT - 2 * PLAYER_RADIUS;
const NOSE_SIZE = PLAYER_RADIUS * 0.5;

// ecctrl turns the body so its local +Z points along the movement direction.
export function PlayerAvatar() {
  const group = useRef<Group>(null);

  useFrame(({ clock }) => {
    const node = group.current;
    if (!node) return;
    const motion = MOTION[usePlayerStore.getState().animation];
    node.position.y = Math.sin(clock.elapsedTime * motion.bobFrequency) * motion.bobAmplitude;
    node.rotation.x = motion.lean;
  });

  return (
    <group ref={group}>
      <mesh castShadow>
        <capsuleGeometry args={[PLAYER_RADIUS, CYLINDER_LENGTH, 4, 12]} />
        <meshStandardMaterial color="#e8c9a0" />
      </mesh>
      <mesh castShadow position={[0, PLAYER_HEIGHT / 4, PLAYER_RADIUS]}>
        <boxGeometry args={[NOSE_SIZE, NOSE_SIZE, NOSE_SIZE]} />
        <meshStandardMaterial color="#c0392b" />
      </mesh>
    </group>
  );
}
