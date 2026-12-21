import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group } from "three";
import { INTERPOLATION_DELAY_MS } from "@church/shared";
import { remoteClock, sampleRemotePlayer, type RemoteView } from "../../net/remotePlayers";
import { tagAnchorHeightFor } from "../avatar/avatarHeights";

// `--z-tags` (5) in theme.css: below the HUD (10), the prompt, modals and the loading screen.
const Z_INDEX_RANGE: [number, number] = [5, 0];
const pose: RemoteView = {
  x: 0,
  y: 0,
  z: 0,
  rotY: 0,
  anim: "idle",
  emote: "",
  emoteSince: 0,
  seated: false,
  bodyPreset: "",
  outfitColor: "",
  outfitStyle: "",
};

/**
 * A name above one remote avatar. The anchor group follows the interpolated position through
 * a ref; no React state changes per frame. The name is a React text node, never HTML.
 */
export function NameTag({ id, name }: { id: string; name: string }) {
  const anchor = useRef<Group>(null);

  // Priority -1 runs before drei's own update, so the tag uses this frame's position.
  useFrame(() => {
    const node = anchor.current;
    if (!node) return;
    if (!sampleRemotePlayer(id, remoteClock() - INTERPOLATION_DELAY_MS, pose)) return;
    node.position.set(pose.x, pose.y + tagAnchorHeightFor(pose.bodyPreset), pose.z);
  }, -1);

  return (
    <group ref={anchor}>
      <Html center pointerEvents="none" zIndexRange={Z_INDEX_RANGE}>
        <div className="bg-bg-hud text-text-inverse pointer-events-none max-w-40 truncate rounded-full px-3 py-1 font-sans text-sm leading-tight font-semibold whitespace-nowrap shadow-sm select-none [text-shadow:0_1px_2px_rgba(0,0,0,0.6)]">
          {name}
        </div>
      </Html>
    </group>
  );
}
