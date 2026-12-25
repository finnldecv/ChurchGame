import { Canvas } from "@react-three/fiber";
import { useEffect, useState } from "react";
import { PREVIEW_LIGHT_COLOR } from "../../game/scenes/palette";
import { AVATAR_ASSET_NAME } from "../../game/assets/assetNames";
import { RotatingAvatar } from "../../game/avatar/RotatingAvatar";
import { useAssetStore } from "../../stores/assetStore";
import { useAvatarDraftStore } from "../../stores/avatarDraftStore";

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => window.matchMedia(REDUCED_MOTION_QUERY).matches);
  useEffect(() => {
    const query = window.matchMedia(REDUCED_MOTION_QUERY);
    const onChange = () => setReduced(query.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);
  return reduced;
}

/**
 * A second, small canvas: the avatar the draft describes, turning slowly. It exists only while
 * the creator modal is open (the modal unmounts its content on close, and r3f disposes the
 * renderer with the canvas). Cheap on purpose: pixel ratio 1, no shadows, no post effects.
 */
export function AvatarPreview() {
  const bodyPreset = useAvatarDraftStore((state) => state.bodyPreset);
  const outfitColor = useAvatarDraftStore((state) => state.outfitColor);
  const outfitStyle = useAvatarDraftStore((state) => state.outfitStyle);
  const reducedMotion = usePrefersReducedMotion();

  // The avatar streams after the join, but the choice is made before it: let it load now.
  useEffect(() => useAssetStore.getState().release(AVATAR_ASSET_NAME), []);

  return (
    <div
      role="img"
      aria-label="Preview of your avatar"
      className="bg-bg-surface-muted mx-auto h-32 w-full max-w-40 overflow-hidden rounded-2xl sm:h-50"
    >
      <Canvas dpr={1} camera={{ position: [0, 0.1, 3.4], fov: 30 }} gl={{ antialias: true }}>
        <ambientLight intensity={0.8} color={PREVIEW_LIGHT_COLOR} />
        <directionalLight position={[2, 3, 4]} intensity={1.6} color={PREVIEW_LIGHT_COLOR} />
        <RotatingAvatar
          bodyPreset={bodyPreset}
          outfitStyle={outfitStyle}
          outfitColor={outfitColor}
          spin={!reducedMotion}
        />
      </Canvas>
    </div>
  );
}
