import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group } from "three";
import { INTERPOLATION_DELAY_MS, PLAYER_HEIGHT } from "@church/shared";
import { remoteClock, sampleRemotePlayer, type RemoteView } from "../../net/remotePlayers";
import { NAME_TAG_HEAD_MARGIN } from "../../settings/remoteSettings";

// Below the HUD (z-10) and the loading screen and modals (z-20 and up).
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
    node.position.set(pose.x, pose.y + PLAYER_HEIGHT + NAME_TAG_HEAD_MARGIN, pose.z);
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
