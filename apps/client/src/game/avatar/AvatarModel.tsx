import { useMemo } from "react";
import { ModelSlot } from "../assets/ModelSlot";
import { AVATAR_ASSET_NAME } from "../assets/assetNames";
import { checkAvatarScene } from "./avatarContract";
import { AvatarRig } from "./AvatarRig";
import { CapsuleAvatar } from "./CapsuleAvatar";
import type { RigInput } from "./rigController";

/**
 * Fills `out` with what the avatar is doing. `time` is the frame clock in seconds. Called once a
 * frame by the drawn avatar, so it must allocate nothing and call no `set`.
 */
export type AvatarStateReader = (out: RigInput, time: number) => void;

interface AvatarModelProps {
  bodyPreset: string;
  outfitStyle: string;
  outfitColor: string;
  /** The avatar's state each frame. Without it the avatar stays in its base pose (the creator preview). */
  read?: AvatarStateReader;
}

/**
 * The drawn avatar of the local player and the creator preview (Spec 31): the rigged model once
 * it is loaded and follows the contract, the capsule while it downloads and for good if the model
 * is missing or broken (one warning, the game plays). The origin is the center of the physics
 * capsule; the model's feet sit at its bottom.
 */
export function AvatarModel({ bodyPreset, outfitStyle, outfitColor, read }: AvatarModelProps) {
  return (
    <ModelSlot
      name={AVATAR_ASSET_NAME}
      fallback={<CapsuleAvatar bodyPreset={bodyPreset} outfitColor={outfitColor} read={read} />}
    >
      {({ scene, animations }) => (
        <ValidAvatar
          scene={scene}
          animations={animations}
          bodyPreset={bodyPreset}
          outfitStyle={outfitStyle}
          outfitColor={outfitColor}
          read={read}
        />
      )}
    </ModelSlot>
  );
}

interface ValidAvatarProps {
  scene: Parameters<typeof checkAvatarScene>[0];
  animations: Parameters<typeof checkAvatarScene>[1];
  bodyPreset: string;
  outfitStyle: string;
  outfitColor: string;
  read?: AvatarStateReader;
}

/** Throws (so the model boundary shows the capsule and warns once) if the model breaks the contract. */
function ValidAvatar({
  scene,
  animations,
  bodyPreset,
  outfitStyle,
  outfitColor,
  read,
}: ValidAvatarProps) {
  useMemo(() => {
    const problems = checkAvatarScene(scene, animations);
    if (problems.length > 0) throw new Error(`avatar contract: ${problems.join("; ")}`);
  }, [scene, animations]);
  return (
    <AvatarRig
      scene={scene}
      animations={animations}
      bodyPreset={bodyPreset}
      outfitStyle={outfitStyle}
      outfitColor={outfitColor}
      read={read}
    />
  );
}
