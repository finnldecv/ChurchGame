import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group } from "three";
import { AvatarModel } from "./AvatarModel";

/** Degrees per second. Slow enough to look at, fast enough to see the whole body. */
const SPIN_DEGREES_PER_SECOND = 20;
const SPIN_RADIANS_PER_SECOND = (SPIN_DEGREES_PER_SECOND * Math.PI) / 180;

interface RotatingAvatarProps {
  bodyPreset: string;
  outfitStyle: string;
  outfitColor: string;
  /** False stops the spin (reduced motion). The avatar then faces the viewer. */
  spin: boolean;
}

/** The avatar turning slowly about its vertical axis, for the creator preview. */
export function RotatingAvatar({
  bodyPreset,
  outfitStyle,
  outfitColor,
  spin,
}: RotatingAvatarProps) {
  const group = useRef<Group>(null);

  useFrame((_, delta) => {
    const node = group.current;
    if (!node) return;
    if (spin) node.rotation.y += SPIN_RADIANS_PER_SECOND * delta;
    else node.rotation.y = 0;
  });

  return (
    <group ref={group}>
      <AvatarModel bodyPreset={bodyPreset} outfitStyle={outfitStyle} outfitColor={outfitColor} />
    </group>
  );
}
