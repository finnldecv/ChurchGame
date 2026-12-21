import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useRef } from "react";
import type { AnimationClip, Group, Object3D } from "three";
import { PLAYER_HEIGHT } from "@church/shared";
import { scaleFor } from "./avatarLook";
import type { AvatarStateReader } from "./AvatarModel";
import { RigController, createRigInput } from "./rigController";

const input = createRigInput();

interface AvatarRigProps {
  /** The cached model scene. Cloned here, never modified. */
  scene: Object3D;
  animations: readonly AnimationClip[];
  bodyPreset: string;
  /** Outfit style and color ids. Unknown ids show the default. */
  outfitStyle: string;
  outfitColor: string;
  read?: AvatarStateReader;
}

/**
 * One rigged avatar: its own clone of the model and a mixer. The clone is made once and freed with
 * the component; geometry and textures stay shared with the cached model, the material is a clone
 * with its own outfit color (Spec 32). The body preset scales
 * the model about its feet like it scaled the capsule; the physics capsule never changes.
 */
export function AvatarRig({
  scene,
  animations,
  bodyPreset,
  outfitStyle,
  outfitColor,
  read,
}: AvatarRigProps) {
  const holder = useRef<Group>(null);
  const controller = useRef<RigController | null>(null);

  // A layout effect, so the rig is in place before the first paint and the capsule that showed
  // while loading is replaced without a blank frame. The clone is added by hand: no React state.
  useLayoutEffect(() => {
    const parent = holder.current;
    if (!parent) return;
    const made = new RigController(scene, animations);
    parent.add(made.root);
    controller.current = made;
    return () => {
      made.dispose();
      controller.current = null;
    };
  }, [scene, animations]);

  // After the effect above, so the controller exists. A new choice in the creator shows at once.
  useLayoutEffect(() => {
    controller.current?.look.set(outfitStyle, outfitColor);
  }, [scene, animations, outfitStyle, outfitColor]);

  useFrame(({ clock }, delta) => {
    const rig = controller.current;
    if (!rig) return;
    if (read) read(input, clock.elapsedTime);
    else resetInput();
    rig.apply(input);
    rig.update(delta);
  });

  const scale = scaleFor(bodyPreset);
  return (
    <group position={[0, -PLAYER_HEIGHT / 2, 0]} scale={[scale.width, scale.height, scale.width]}>
      <group ref={holder} />
    </group>
  );
}

function resetInput(): void {
  input.anim = "idle";
  input.emote = "";
  input.seated = false;
  input.emoteElapsedSeconds = 0;
}
