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
import { useRemotePlayersStore } from "../../stores/remotePlayersStore";
import { useGraphicsSettings } from "../useGraphicsSettings";
import { NameTag } from "./NameTag";

interface Candidate {
  id: string;
  distanceSquared: number;
}

const byDistance = (a: Candidate, b: Candidate) => a.distanceSquared - b.distanceSquared;
const sameIds = (a: string[], b: string[]) =>
  a.length === b.length && a.every((id, i) => id === b[i]);

/**
 * Tags for the nearest remote players only. The choice is redone a few times a second, kept in a
 * ref, and React re-renders only when the chosen set changes. Players hidden by the draw
 * distance get no tag either.
 */
export function RemoteNameTags() {
  const { drawDistance } = useGraphicsSettings();
  const players = useRemotePlayersStore((state) => state.players);
  const [taggedIds, setTaggedIds] = useState<string[]>([]);
  const lastSelection = useRef(Number.NEGATIVE_INFINITY);
  const chosen = useRef<string[]>([]);

  const select = useRef({
    candidates: [] as Candidate[],
    cameraX: 0,
    cameraY: 0,
    cameraZ: 0,
    maxSquared: 0,
    visit: (id: string, pose: RemotePose) => {
      const s = select.current;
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
    s.cameraX = camera.position.x;
    s.cameraY = camera.position.y;
    s.cameraZ = camera.position.z;
    const reach = Math.min(NAME_TAG_MAX_DISTANCE, drawDistance);
    s.maxSquared = reach * reach;
    forEachRemotePose(remoteClock() - INTERPOLATION_DELAY_MS, s.visit);
    const ids = s.candidates
      .sort(byDistance)
      .slice(0, NAME_TAG_MAX_COUNT)
      .map((candidate) => candidate.id)
      .sort();
    if (sameIds(ids, chosen.current)) return;
    chosen.current = ids;
    setTaggedIds(ids);
  });

  return (
    <>
      {players
        .filter((player) => taggedIds.includes(player.id))
        .map((player) => (
          <NameTag key={player.id} id={player.id} name={player.name} />
        ))}
    </>
  );
}
