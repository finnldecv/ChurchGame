import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useRef, useState } from "react";
import type { Group } from "three";
import { INTERPOLATION_DELAY_MS } from "@church/shared";
import { remoteClock, sampleRemotePlayer, type RemoteView } from "../../net/remotePlayers";
import { BUBBLE_DURATION_MS, BUBBLE_FADE_MS, BUBBLE_TAG_GAP_PX } from "../../settings/chatSettings";
import { usePlayerStore } from "../../stores/playerStore";
import { tagAnchorHeightFor } from "../avatar/avatarHeights";
import { localPosition } from "../player/localPosition";

// Below the HUD (z-10) and the loading screen and modals (z-20 and up), like the name tags.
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

type Phase = "in" | "shown" | "out" | "gone";

interface SpeechBubbleProps {
  /** Session id of the speaker. */
  senderId: string;
  /** True for the local player, who is placed from `localPosition` instead of a snapshot. */
  local: boolean;
  /** Already cut for the bubble. Rendered as a text node, never HTML (invariant 3). */
  text: string;
  /** Client time (ms) the message arrived. The bubble expires `BUBBLE_DURATION_MS` after it. */
  shownAt: number;
}

/**
 * A speech bubble above one avatar. Mount it with a key that changes per message, so a new
 * message replaces the old bubble. It fades in, waits out the rest of its time, fades out and
 * renders nothing. The time is counted from arrival, so a bubble that leaves the nearby set and
 * comes back while the message is fresh returns and still expires on time.
 */
export function SpeechBubble({ senderId, local, text, shownAt }: SpeechBubbleProps) {
  const anchor = useRef<Group>(null);
  const [phase, setPhase] = useState<Phase>(() =>
    BUBBLE_DURATION_MS - (Date.now() - shownAt) <= 0 ? "gone" : "in",
  );

  useEffect(() => {
    const remaining = BUBBLE_DURATION_MS - (Date.now() - shownAt);
    if (remaining <= 0) return;
    // One frame at opacity 0 first, so the CSS transition has something to fade from.
    const frame = requestAnimationFrame(() => setPhase("shown"));
    const fadeOut = setTimeout(() => setPhase("out"), remaining);
    const remove = setTimeout(() => setPhase("gone"), remaining + BUBBLE_FADE_MS);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(fadeOut);
      clearTimeout(remove);
    };
  }, [shownAt]);

  // Priority -1 runs before drei's own update, so the bubble uses this frame's position.
  useFrame(() => {
    const node = anchor.current;
    if (!node) return;
    if (local) {
      node.position.set(
        localPosition.x,
        localPosition.y + tagAnchorHeightFor(usePlayerStore.getState().avatar.bodyPreset),
        localPosition.z,
      );
    } else if (sampleRemotePlayer(senderId, remoteClock() - INTERPOLATION_DELAY_MS, pose)) {
      node.position.set(pose.x, pose.y + tagAnchorHeightFor(pose.bodyPreset), pose.z);
    }
  }, -1);

  if (phase === "gone") return null;
  return (
    <group ref={anchor}>
      {/* Not `center`: the bubble's bottom edge sits a fixed pixel gap above the anchor (where
          the name tag is centered), so the two never overlap at any distance. */}
      <Html pointerEvents="none" zIndexRange={Z_INDEX_RANGE}>
        <div
          style={{ bottom: BUBBLE_TAG_GAP_PX, transitionDuration: `${BUBBLE_FADE_MS}ms` }}
          className={`bg-bg-surface text-text-primary pointer-events-none absolute left-0 w-max max-w-48 -translate-x-1/2 rounded-2xl px-3 py-2 font-sans text-sm leading-snug shadow-md transition-opacity ease-out select-none [overflow-wrap:anywhere] after:absolute after:top-full after:left-1/2 after:-translate-x-1/2 after:border-x-[6px] after:border-t-[7px] after:border-x-transparent after:border-t-bg-surface after:content-[''] ${
            phase === "shown" ? "opacity-100" : "opacity-0"
          }`}
        >
          {text}
        </div>
      </Html>
    </group>
  );
}
