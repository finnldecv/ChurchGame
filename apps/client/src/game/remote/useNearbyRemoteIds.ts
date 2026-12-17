import { useFrame } from "@react-three/fiber";
import { useRef, useState } from "react";
import { INTERPOLATION_DELAY_MS } from "@church/shared";
import type { RemotePose } from "../../net/interpolation";
import { forEachRemotePose, remoteClock } from "../../net/remotePlayers";
import {
  NAME_TAG_MAX_COUNT,
  NAME_TAG_MAX_DISTANCE,
  NAME_TAG_SELECT_INTERVAL_MS,
} from "../../settings/remoteSettings";
import { useHiddenPlayersStore } from "../../stores/hiddenPlayersStore";
import { useGraphicsSettings } from "../useGraphicsSettings";

interface Candidate {
  id: string;
  distanceSquared: number;
}

const byDistance = (a: Candidate, b: Candidate) => a.distanceSquared - b.distanceSquared;
const sameIds = (a: string[], b: string[]) =>
  a.length === b.length && a.every((id, i) => id === b[i]);

/**
 * The ids of the nearest remote players (at most `NAME_TAG_MAX_COUNT`, within
 * `NAME_TAG_MAX_DISTANCE` and the preset's draw distance). Name tags and speech bubbles both use
 * this, so neither adds DOM beyond that cap. The choice is redone a few times a second and kept
 * in a ref; React re-renders only when the set changes.
 */
export function useNearbyRemoteIds(): string[] {
  const { drawDistance } = useGraphicsSettings();
  const [ids, setIds] = useState<string[]>([]);
  const lastSelection = useRef(Number.NEGATIVE_INFINITY);
  const chosen = useRef<string[]>([]);

  const select = useRef({
    candidates: [] as Candidate[],
    cameraX: 0,
    cameraY: 0,
    cameraZ: 0,
    maxSquared: 0,
    hidden: new Set<string>() as ReadonlySet<string>,
    visit: (id: string, pose: RemotePose) => {
      const s = select.current;
      // A hidden player takes no tag or bubble slot.
      if (s.hidden.has(id)) return;
      const dx = pose.x - s.cameraX;
      const dy = pose.y - s.cameraY;
      const dz = pose.z - s.cameraZ;
      const distanceSquared = dx * dx + dy * dy + dz * dz;
      if (distanceSquared <= s.maxSquared) s.candidates.push({ id, distanceSquared });
    },
  });

  useFrame(({ camera }) => {
    const now = performance.now();
    if (now - lastSelection.current < NAME_TAG_SELECT_INTERVAL_MS) return;
    lastSelection.current = now;
    const s = select.current;
    s.candidates.length = 0;
    s.hidden = useHiddenPlayersStore.getState().ids;
    s.cameraX = camera.position.x;
    s.cameraY = camera.position.y;
    s.cameraZ = camera.position.z;
    const reach = Math.min(NAME_TAG_MAX_DISTANCE, drawDistance);
    s.maxSquared = reach * reach;
    forEachRemotePose(remoteClock() - INTERPOLATION_DELAY_MS, s.visit);
    const next = s.candidates
      .sort(byDistance)
      .slice(0, NAME_TAG_MAX_COUNT)
      .map((candidate) => candidate.id)
      .sort();
    if (sameIds(next, chosen.current)) return;
    chosen.current = next;
    setIds(next);
  });

  return ids;
}
