import { Callbacks, type Room } from "@colyseus/sdk";
import { PLAYER_ANIMATIONS, type AnimationName } from "@church/shared";
import { useBlockListStore } from "../stores/blockListStore";
import { useChatStore } from "../stores/chatStore";
import { useRemotePlayersStore } from "../stores/remotePlayersStore";
import { SnapshotBuffer, type RemotePose } from "./interpolation";

// Positions live here, not in Zustand: they change about 20 times a second per player.
// `game/` reads them through the functions below (invariant 5).
const buffers = new Map<string, SnapshotBuffer>();
let stopMirror: (() => void) | undefined;

/** The fields of a state `Player` this mirror reads. */
interface PlayerLike {
  name: string;
  userKey?: string;
  x: number;
  y: number;
  z: number;
  rotY: number;
  anim: string;
}

const scratch: RemotePose = { x: 0, y: 0, z: 0, rotY: 0, anim: "idle" };

function isAnimation(value: string): value is AnimationName {
  return (PLAYER_ANIMATIONS as readonly string[]).includes(value);
}

/** Reads a state player into `scratch`. Null if a number is not finite. */
function readPose(player: PlayerLike): RemotePose | null {
  const { x, y, z, rotY } = player;
  if (![x, y, z, rotY].every(Number.isFinite)) return null;
  scratch.x = x;
  scratch.y = y;
  scratch.z = z;
  scratch.rotY = rotY;
  scratch.anim = isAnimation(player.anim) ? player.anim : "idle";
  return scratch;
}

function pushSnapshot(id: string, player: PlayerLike): void {
  const pose = readPose(player);
  if (pose) buffers.get(id)?.push(performance.now(), pose);
}

/**
 * Mirrors `state.players` into the interpolation buffers and the id/name store. The local
 * session id is skipped, so there is never a ghost of our own avatar. Safe to call again:
 * a previous mirror is stopped first.
 */
export function startRemotePlayers(room: Room): void {
  stopRemotePlayers();
  const callbacks = Callbacks.get(room);
  const ownId = room.sessionId;
  const perPlayer = new Map<string, Array<() => void>>();
  const ownState = (
    room.state as { players?: { get(id: string): PlayerLike | undefined } } | undefined
  )?.players?.get(ownId);
  useRemotePlayersStore.getState().setOwnUserKey(ownState?.userKey ?? "");

  const stopAdd = callbacks.onAdd(
    "players" as never,
    ((player: PlayerLike, id: string) => {
      if (id === ownId) return;
      buffers.set(id, new SnapshotBuffer());
      pushSnapshot(id, player);
      const userKey = player.userKey ?? "";
      useRemotePlayersStore.getState().add({ id, name: player.name, userKey });
      useBlockListStore.getState().refreshName(userKey, player.name);
      perPlayer.set(id, [
        callbacks.onChange(player, () => {
          pushSnapshot(id, player);
          const key = player.userKey ?? "";
          useRemotePlayersStore.getState().update(id, { name: player.name, userKey: key });
          useBlockListStore.getState().refreshName(key, player.name);
        }),
      ]);
    }) as never,
    true,
  );

  const stopRemove = callbacks.onRemove(
    "players" as never,
    ((_player: PlayerLike, id: string) => {
      for (const stop of perPlayer.get(id) ?? []) stop();
      perPlayer.delete(id);
      buffers.delete(id);
      useRemotePlayersStore.getState().remove(id);
      // Their speech bubble goes with them.
      useChatStore.getState().removeSender(id);
    }) as never,
  );

  stopMirror = () => {
    stopAdd();
    stopRemove();
    for (const stops of perPlayer.values()) for (const stop of stops) stop();
    perPlayer.clear();
  };
}

export function stopRemotePlayers(): void {
  stopMirror?.();
  stopMirror = undefined;
  buffers.clear();
  useRemotePlayersStore.getState().clear();
}

/** The clock the buffers are stamped with. Sample at `remoteClock() - INTERPOLATION_DELAY_MS`. */
export function remoteClock(): number {
  return performance.now();
}

/** Writes one remote player's pose at `renderTime` into `out`. False if unknown or empty. */
export function sampleRemotePlayer(id: string, renderTime: number, out: RemotePose): boolean {
  return buffers.get(id)?.sample(renderTime, out) ?? false;
}

const visitPose: RemotePose = { x: 0, y: 0, z: 0, rotY: 0, anim: "idle" };

/**
 * Calls `visit` once per remote player with a pose sampled at `renderTime`. The pose object is
 * reused between calls: read it, do not keep it.
 */
export function forEachRemotePose(
  renderTime: number,
  visit: (id: string, pose: RemotePose) => void,
): void {
  for (const [id, buffer] of buffers) {
    if (buffer.sample(renderTime, visitPose)) visit(id, visitPose);
  }
}
