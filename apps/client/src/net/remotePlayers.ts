import { Callbacks, type Room } from "@colyseus/sdk";
import { PLAYER_ANIMATIONS, isEmoteName, type AnimationName, type EmoteName } from "@church/shared";
import { useBlockListStore } from "../stores/blockListStore";
import { useChatStore } from "../stores/chatStore";
import { useRemotePlayersStore } from "../stores/remotePlayersStore";
import { SnapshotBuffer, type RemotePose } from "./interpolation";

// Positions live here, not in Zustand: they change about 20 times a second per player.
// `game/` reads them through the functions below (invariant 5).
const buffers = new Map<string, SnapshotBuffer>();
// The emote each remote player plays, and when this client first saw it (performance.now, ms).
// Not interpolated: emote changes are rare events, so the pose follows the latest value.
interface EmoteEntry {
  emote: EmoteName | "";
  since: number;
}
const emotes = new Map<string, EmoteEntry>();
// Whether each remote player holds a seat (`seatId` is set). Not interpolated: a rare event.
const seated = new Map<string, boolean>();

// The look (body preset and outfit color ids) each remote player chose. Fixed after joining, but
// read from the state on every change so a late or changed value is picked up.
interface LookEntry {
  bodyPreset: string;
  outfitColor: string;
  outfitStyle: string;
}
const looks = new Map<string, LookEntry>();

/** A remote player's pose plus what the avatar is doing besides moving, and how it looks. */
export interface RemoteView extends RemotePose {
  /** Body preset id as the server sent it. Unknown ids are drawn with the default look. */
  bodyPreset: string;
  /** Outfit color id as the server sent it. */
  outfitColor: string;
  /** Outfit style id as the server sent it ("" from an older server: the default style). */
  outfitStyle: string;
  emote: EmoteName | "";
  /** `remoteClock()` time (ms) when `emote` was first seen. Meaningless when `emote` is "". */
  emoteSince: number;
  /** True while the player holds a seat: the seated pose wins over `anim` and `emote`. */
  seated: boolean;
}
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
  emote?: string;
  seatId?: string;
  bodyPreset?: string;
  outfitColor?: string;
  outfitStyle?: string;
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
  trackEmote(id, player);
  seated.set(id, typeof player.seatId === "string" && player.seatId !== "");
  trackLook(id, player);
}

/** Records the player's look. Only strings are kept; they are resolved when drawn. */
function trackLook(id: string, player: PlayerLike): void {
  const bodyPreset = typeof player.bodyPreset === "string" ? player.bodyPreset : "";
  const outfitColor = typeof player.outfitColor === "string" ? player.outfitColor : "";
  const outfitStyle = typeof player.outfitStyle === "string" ? player.outfitStyle : "";
  const known = looks.get(id);
  if (known) {
    known.bodyPreset = bodyPreset;
    known.outfitColor = outfitColor;
    known.outfitStyle = outfitStyle;
  } else {
    looks.set(id, { bodyPreset, outfitColor, outfitStyle });
  }
}

/** Records the latest emote, and restarts its clock only when the value changes. */
function trackEmote(id: string, player: PlayerLike): void {
  const next = isEmoteName(player.emote) ? player.emote : "";
  const known = emotes.get(id);
  if (known && known.emote === next) return;
  if (known) {
    known.emote = next;
    known.since = performance.now();
  } else {
    emotes.set(id, { emote: next, since: performance.now() });
  }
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
      emotes.delete(id);
      seated.delete(id);
      looks.delete(id);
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
  emotes.clear();
  seated.clear();
  looks.clear();
  useRemotePlayersStore.getState().clear();
}

/** The clock the buffers are stamped with. Sample at `remoteClock() - INTERPOLATION_DELAY_MS`. */
export function remoteClock(): number {
  return performance.now();
}

/** Writes one remote player's pose at `renderTime` into `out`. False if unknown or empty. */
export function sampleRemotePlayer(id: string, renderTime: number, out: RemoteView): boolean {
  if (!buffers.get(id)?.sample(renderTime, out)) return false;
  writeEmote(id, out);
  return true;
}

function writeEmote(id: string, out: RemoteView): void {
  const entry = emotes.get(id);
  out.emote = entry?.emote ?? "";
  out.emoteSince = entry?.since ?? 0;
  out.seated = seated.get(id) ?? false;
  const look = looks.get(id);
  out.bodyPreset = look?.bodyPreset ?? "";
  out.outfitColor = look?.outfitColor ?? "";
  out.outfitStyle = look?.outfitStyle ?? "";
}

const visitPose: RemoteView = {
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
 * Calls `visit` once per remote player with a pose sampled at `renderTime`. The pose object is
 * reused between calls: read it, do not keep it.
 */
export function forEachRemotePose(
  renderTime: number,
  visit: (id: string, pose: RemoteView) => void,
): void {
  for (const [id, buffer] of buffers) {
    if (!buffer.sample(renderTime, visitPose)) continue;
    writeEmote(id, visitPose);
    visit(id, visitPose);
  }
}
