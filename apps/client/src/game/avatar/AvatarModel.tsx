import { PLAYER_HEIGHT, PLAYER_RADIUS } from "@church/shared";
import { AVATAR_NOSE_COLOR, NOSE_SIZE, colorFor, feetOffsetY, scaleFor } from "./avatarLook";

const CYLINDER_LENGTH = PLAYER_HEIGHT - 2 * PLAYER_RADIUS;

interface AvatarModelProps {
  bodyPreset: string;
  outfitColor: string;
}

/**
 * The drawn placeholder body: a capsule in the outfit color and a nose box showing the facing
 * direction (+Z). Its origin is the center of the unscaled body; the preset stretches it around
 * the feet, so the feet stay where the physics capsule's feet are. Used by the local avatar and
 * the creator preview; the remote avatars draw the same shape through instancing.
 */
export function AvatarModel({ bodyPreset, outfitColor }: AvatarModelProps) {
  const scale = scaleFor(bodyPreset);
  return (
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
  );
}
