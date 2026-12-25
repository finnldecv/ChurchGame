import { Client, type Room } from "@colyseus/sdk";
import {
  DEFAULT_AVATAR,
  INVALID_AVATAR_MESSAGE,
  MESSAGE,
  ROOM_NAME,
  chatMessageSchema,
  candleResultSchema,
  chatRejectedSchema,
  hiddenPlayersSchema,
  reportResultSchema,
  displayNameSchema,
  friendRequestResultSchema,
  positionCorrectionSchema,
  sitRejectedSchema,
  type Avatar,
  type JoinOptions,
} from "@church/shared";
import { useAvatarDraftStore } from "../stores/avatarDraftStore";
import { useBlockListStore } from "../stores/blockListStore";
import { useCandleStore } from "../stores/candleStore";
import { useChatStore } from "../stores/chatStore";
import { useConnectionStore } from "../stores/connectionStore";
import { useFriendStore } from "../stores/friendStore";
import { useHiddenPlayersStore } from "../stores/hiddenPlayersStore";
import { usePlayerStore } from "../stores/playerStore";
import { showToast } from "../stores/toastStore";
import { useRemotePlayersStore } from "../stores/remotePlayersStore";
import { useReportStore } from "../stores/reportStore";
import { requestGuestToken } from "./api";
import { joinWithIdentity } from "./authJoin";
import { authSession } from "./authSession";
import { sendBlockList, setBlockListSend } from "./blockListSender";
import { setCandleSend } from "./candleSender";
import { startCandleMirror, stopCandleMirror } from "./candles";
import { ensureTodaysVerse } from "./verseApi";
import { setChatSend } from "./chatSender";
import { setEmoteSend } from "./emoteSender";
import { setFriendRequestSend } from "./friendSender";
import { refreshFriends, requestFriendHall } from "./friendsApi";
import { switchHall } from "./hallSwitch";
import { startOwnEmote } from "./ownEmote";
import { startOwnSeat } from "./ownSeat";
import { SIT_REJECTED_MESSAGES } from "../settings/interactionLabels";
import { friendRequestText } from "../settings/friendText";
import { joinErrorMessage } from "./joinError";
import { netConfig } from "./config";
import { clearSavedAvatar, saveAvatar } from "./avatarChoice";
import { getStoredName, storeName } from "./displayName";
import { clearToken, getStoredToken, storeToken } from "./guestToken";
import { pauseLocalSends, resumeLocalSends, setActiveSender } from "./localPose";
import { setSeatSend } from "./seatSender";
import { createMovementSender, type MovementSender } from "./movementSender";
import { readHall, readOwnAvatar, readOwnPose, type OwnPose } from "./ownSpawn";
import { backoffFromDelays, reconnectDelaysMs } from "./reconnect";
import { setReportSend } from "./reportSender";
import { clearReconnectToken, getReconnectToken, storeReconnectToken } from "./reconnectToken";
import { startRemotePlayers, stopRemotePlayers } from "./remotePlayers";

const client = new Client(netConfig.serverUrl);

// Give up waiting for our own entry in the room state after this long.
const SPAWN_WAIT_MS = 5000;

// A `sit` pauses pose sends for at most this long if the server never answers.
const SIT_PAUSE_MAX_MS = 1000;

// Shown when a joined connection ended and could not be restored.
const CONNECTION_LOST_MESSAGE = "Connection lost";
// After a reconnect, wait this long for the server to resend the state before reading it.
const RECONNECT_STATE_WAIT_MS = 1500;

let room: Room | undefined;
// Stops the mirror of our own `Player.emote`.
let stopOwnEmote: (() => void) | undefined;
// Stops the mirror of our own `Player.seatId`.
let stopOwnSeat: (() => void) | undefined;
let joining: Promise<void> | undefined;
// Bumped by every join/leave call so a leave that is immediately followed by
// a join (React StrictMode's mount/unmount/mount) cancels itself.
let epoch = 0;

async function ensureToken(): Promise<string> {
  const stored = getStoredToken();
  if (stored) return stored;
  const token = await requestGuestToken();
  storeToken(token);
  return token;
}

/** `roomId` names a friend's room; without it the server picks a hall with space. */
function joinWithToken(name: string, avatar: Avatar, roomId?: string): Promise<Room> {
  return joinWithIdentity(
    (token) => {
      const options = { token, name, avatar } satisfies JoinOptions;
      return roomId === undefined
        ? client.joinOrCreate(ROOM_NAME, options)
        : client.joinById(roomId, options);
    },
    {
      accountToken: authSession.freshAccountToken,
      guestToken: ensureToken,
      dropGuestToken: clearToken,
      link: authSession.relink,
    },
  );
}

/** Resolves with our own server-held pose, waiting for the first state if needed. */
function waitForOwnPose(joined: Room): Promise<OwnPose> {
  return new Promise((resolve, reject) => {
    const check = () => {
      const pose = readOwnPose(joined.state, joined.sessionId);
      if (!pose) return false;
      clearTimeout(timer);
      joined.onStateChange.remove(check);
      resolve(pose);
      return true;
    };
    const timer = setTimeout(() => {
      joined.onStateChange.remove(check);
      reject(new Error("The server did not send your position"));
    }, SPAWN_WAIT_MS);
    if (!check()) joined.onStateChange(check);
  });
}

/** Resolves on the next state update, or after `ms` if none comes. Never rejects. */
function nextStateOrTimeout(joined: Room, ms: number): Promise<void> {
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      joined.onStateChange.remove(done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    joined.onStateChange(done);
  });
}

/** Retries are done by the SDK on the same room object. This sets its schedule (reconnect.ts). */
function configureReconnection(joined: Room): void {
  const delays = reconnectDelaysMs();
  joined.reconnection.minUptime = 0;
  joined.reconnection.maxRetries = delays.length;
  joined.reconnection.minDelay = 0;
  joined.reconnection.maxDelay = Math.max(0, ...delays);
  joined.reconnection.backoff = backoffFromDelays(delays);
}

/** The saved list without our own key (two tabs of one guest share a key, and you cannot block yourself). */
function savedList() {
  const own = useRemotePlayersStore.getState().ownUserKey;
  return useBlockListStore.getState().entries.filter((entry) => entry.key !== own);
}

/** The connection is back. Put everything on our side where the server says it is. */
async function restoreAfterReconnect(active: Room, sender: MovementSender): Promise<void> {
  await nextStateOrTimeout(active, RECONNECT_STATE_WAIT_MS);
  if (room !== active) return;
  const pose = readOwnPose(active.state, active.sessionId);
  if (!pose) {
    // The server no longer has us (the window ended just before). Treat it as lost.
    void active.leave().catch(() => undefined);
    return;
  }
  storeReconnectToken(active.reconnectionToken);
  // The server may have lost the list (and a fresh page has no hidden set): send it again.
  sendBlockList(savedList());
  // The mirror restarts from the fresh state; buffers from before the drop are discarded.
  startRemotePlayers(active);
  startCandleMirror(active);
  // So the welcome board opens at once. A failure is silent: the card tries again when opened.
  void ensureTodaysVerse();
  stopOwnEmote?.();
  stopOwnEmote = startOwnEmote(active);
  stopOwnSeat?.();
  stopOwnSeat = startOwnSeat(active);
  // The server's last accepted pose is the truth: go back to it, hold sends until we arrive.
  sender.expectPose(pose, false);
  usePlayerStore.getState().setCorrection({ ...pose });
  useConnectionStore
    .getState()
    .setConnected(active.roomId, active.sessionId, readHall(active.state));
  console.info("reconnected to room", active.roomId);
}

/** Wires a joined room into the stores, the sender and the remote mirror. */
function attach(active: Room, spawn: OwnPose, teleport: boolean): void {
  configureReconnection(active);
  // A new join starts with an empty log (there is no history for late joiners).
  useChatStore.getState().clear();
  useHiddenPlayersStore.getState().clear();
  setChatSend((text) => active.send(MESSAGE.chat, { text }));
  setEmoteSend((emote) => active.send(MESSAGE.emote, { emote }));
  stopOwnEmote?.();
  stopOwnEmote = startOwnEmote(active);
  stopOwnSeat?.();
  stopOwnSeat = startOwnSeat(active);
  // `sit` pauses our pose sends first: a `move` still in flight must not reach the server after the
  // seat was granted (it would stand us up). The seat's `positionCorrection` ends the pause; a
  // refusal does it in the `sitRejected` handler below. `stand` needs no pause: the exit correction
  // holds sends until the body arrives.
  setSeatSend({
    sit: (furnitureId) => {
      pauseLocalSends();
      // The server drops a rate-limited or malformed `sit` without a reply: never stay paused.
      window.setTimeout(() => {
        if (room === active) resumeLocalSends();
      }, SIT_PAUSE_MAX_MS);
      active.send(MESSAGE.sit, { furnitureId });
    },
    stand: () => active.send(MESSAGE.stand, {}),
  });
  active.onMessage(MESSAGE.sitRejected, (payload: unknown) => {
    const rejected = sitRejectedSchema.safeParse(payload);
    if (!rejected.success) return;
    resumeLocalSends();
    showToast(SIT_REJECTED_MESSAGES[rejected.data.reason]);
  });
  useReportStore.getState().close();
  useCandleStore.getState().close();
  setCandleSend((message) => active.send(MESSAGE.lightCandle, message));
  active.onMessage(MESSAGE.candleResult, (payload: unknown) => {
    const result = candleResultSchema.safeParse(payload);
    if (result.success) useCandleStore.getState().receive(result.data);
  });
  setFriendRequestSend((targetId) => active.send(MESSAGE.friendRequest, { targetId }));
  active.onMessage(MESSAGE.friendRequestResult, (payload: unknown) => {
    const result = friendRequestResultSchema.safeParse(payload);
    if (!result.success) return;
    showToast(friendRequestText(result.data));
    // Asking someone who had asked us accepts theirs: the count may have changed.
    if (result.data.ok) void refreshFriends();
  });
  setReportSend((targetId, reason) => active.send(MESSAGE.report, { targetId, reason }));
  active.onMessage(MESSAGE.reportResult, (payload: unknown) => {
    const result = reportResultSchema.safeParse(payload);
    if (result.success) useReportStore.getState().receive(result.data);
  });
  setBlockListSend((entries) => {
    const own = useRemotePlayersStore.getState().ownUserKey;
    active.send(MESSAGE.blockList, { entries: entries.filter((entry) => entry.key !== own) });
  });
  active.onMessage(MESSAGE.hiddenPlayers, (payload: unknown) => {
    const hidden = hiddenPlayersSchema.safeParse(payload);
    if (hidden.success) useHiddenPlayersStore.getState().set(hidden.data.ids);
  });
  active.onMessage(MESSAGE.chatMessage, (payload: unknown) => {
    const message = chatMessageSchema.safeParse(payload);
    if (!message.success) return;
    useChatStore.getState().addMessage(message.data, message.data.senderId === active.sessionId);
  });
  active.onMessage(MESSAGE.chatRejected, (payload: unknown) => {
    const rejected = chatRejectedSchema.safeParse(payload);
    if (!rejected.success) return;
    useChatStore.getState().addNotice(rejected.data.reason, rejected.data.retryAfterMs);
  });
  const sender = createMovementSender({ send: (message) => active.send(MESSAGE.move, message) });
  active.onMessage(MESSAGE.positionCorrection, (payload: unknown) => {
    const correction = positionCorrectionSchema.safeParse(payload);
    if (!correction.success) return;
    // Hold our own sends until the body is back, then carry on from there.
    sender.expectPose(correction.data, false);
    usePlayerStore.getState().setCorrection({ ...correction.data });
  });
  active.onDrop(() => {
    if (room !== active) return;
    // The avatar keeps its place on the server; ours keeps moving, but nothing is sent.
    sender.pause();
    useConnectionStore.getState().setReconnecting();
  });
  active.onReconnect(() => {
    if (room === active) void restoreAfterReconnect(active, sender);
  });
  active.onLeave(() => {
    // Another room has taken over (a hall switch): nothing of ours is this one's to clear.
    if (room !== undefined && room !== active) return;
    clearReconnectToken();
    // Still the current room: nobody asked to leave, so the connection is lost for good.
    const unexpected = room === active;
    if (unexpected) room = undefined;
    setActiveSender(undefined);
    setChatSend(undefined);
    setEmoteSend(undefined);
    setSeatSend(undefined);
    stopOwnEmote?.();
    stopOwnEmote = undefined;
    stopOwnSeat?.();
    stopOwnSeat = undefined;
    setBlockListSend(undefined);
    setReportSend(undefined);
    setFriendRequestSend(undefined);
    setCandleSend(undefined);
    useReportStore.getState().close();
    stopRemotePlayers();
    stopCandleMirror();
    useHiddenPlayersStore.getState().clear();
    usePlayerStore.getState().setSpawn(null);
    usePlayerStore.getState().setCorrection(null);
    if (unexpected) useConnectionStore.getState().setConnectionLost(CONNECTION_LOST_MESSAGE);
    else if (["connected", "reconnecting"].includes(useConnectionStore.getState().status)) {
      // Not while an error is showing: a failed join leaves the room and keeps its message.
      useConnectionStore.getState().setIdle();
    }
  });
  room = active;
  storeReconnectToken(active.reconnectionToken);
  // A resumed tab has no name in the store yet: take the remembered one.
  if (usePlayerStore.getState().displayName === "") {
    usePlayerStore.getState().setDisplayName(getStoredName() ?? "");
  }
  // Our look is what the server holds, the same path remote players take.
  usePlayerStore
    .getState()
    .setAvatar(readOwnAvatar(active.state, active.sessionId) ?? DEFAULT_AVATAR);
  // Spawn first, then connected: Player teleports before input is enabled.
  usePlayerStore.getState().setCorrection(null);
  usePlayerStore.getState().setSpawn({ x: spawn.x, y: spawn.y, z: spawn.z });
  // Sends start once the body has reached the spawn point.
  sender.expectPose(spawn, teleport);
  setActiveSender(sender);
  startRemotePlayers(active);
  startCandleMirror(active);
  // Always sent, even when empty: the reply tells us who has blocked us.
  sendBlockList(savedList());
  // So the Friends button can show waiting requests. A guest asks nothing.
  void refreshFriends();
  useConnectionStore
    .getState()
    .setConnected(active.roomId, active.sessionId, readHall(active.state));
  console.info("joined room", active.roomId, active.sessionId);
}

/** Leaves a half-set-up room without it counting as a lost connection. */
function abandon(joined: Room): void {
  if (room === joined) room = undefined;
  void joined.leave().catch(() => undefined);
}

async function join(rawName: string, avatar: Avatar): Promise<void> {
  const connection = useConnectionStore.getState();
  const name = displayNameSchema.safeParse(rawName);
  if (!name.success) {
    connection.setError(name.error.issues[0]?.message ?? "Enter a valid name");
    return;
  }

  connection.setConnecting();
  let joined: Room | undefined;
  try {
    joined = await joinWithToken(name.data, avatar);
    const spawn = await waitForOwnPose(joined);
    storeName(name.data);
    usePlayerStore.getState().setDisplayName(name.data);
    attach(joined, spawn, true);
    // Only a look the server accepted is remembered, so an abandoned edit is never stored.
    saveAvatar(avatar);
  } catch (error) {
    console.error("Failed to join room", error);
    // A half-finished join must not leave a player standing in the room.
    if (joined) abandon(joined);
    if (error instanceof Error && error.message === INVALID_AVATAR_MESSAGE) {
      // A stale or tampered choice must not be offered (and refused) again.
      clearSavedAvatar();
      useAvatarDraftStore.getState().setAvatar(DEFAULT_AVATAR);
    }
    useConnectionStore.getState().setError(joinErrorMessage(error));
  }
}

/** The one entry point for joining: validates the name, then joins with the chosen avatar. */
export function joinChurch(name: string, avatar: Avatar): Promise<void> {
  if (joining) return joining;
  if (room) return Promise.resolve();
  joining = join(name, avatar).finally(() => {
    joining = undefined;
  });
  return joining;
}

/** Moves from the current room to `joined`, which is ready, and leaves the old one. */
function adopt(from: Room, joined: Room, spawn: OwnPose): void {
  // The mirrors and handlers of the old room go first, so nothing late from it reaches a store.
  stopOwnEmote?.();
  stopOwnEmote = undefined;
  stopOwnSeat?.();
  stopOwnSeat = undefined;
  stopRemotePlayers();
  stopCandleMirror();
  from.removeAllListeners();
  attach(joined, spawn, true);
  void from.leave().catch(() => undefined);
}

async function moveToFriend(from: Room, friendshipId: string): Promise<void> {
  const { displayName, avatar } = usePlayerStore.getState();
  const failure = await switchHall({
    requestHall: () => requestFriendHall(friendshipId),
    currentRoomId: from.roomId,
    join: async (roomId) => {
      const joined = await joinWithToken(displayName, avatar, roomId);
      try {
        const spawn = await waitForOwnPose(joined);
        // The connection we were leaving was lost meanwhile: that already shows "Rejoin".
        if (room !== from) throw new Error("left during the switch");
        return { joined, spawn };
      } catch (error) {
        abandon(joined);
        throw error;
      }
    },
    adopt: ({ joined, spawn }) => adopt(from, joined, spawn),
  });
  if (failure) showToast(failure);
}

/** Goes to the hall an accepted friend is in (Spec 53). Where that is, the server says. */
export function joinFriendHall(friendshipId: string): Promise<void> {
  if (joining) return joining;
  if (!room) return Promise.resolve();
  joining = moveToFriend(room, friendshipId).finally(() => {
    joining = undefined;
  });
  return joining;
}

/**
 * On start: if this tab was in a room a moment ago (a reconnection token is in sessionStorage),
 * try to take the place back before the join modal shows. Failing is normal and silent.
 */
export function resumeChurch(): Promise<void> {
  // Same rule as leaveChurch: a leave right before this (StrictMode) must cancel itself.
  epoch += 1;
  if (joining) return joining;
  if (room) return Promise.resolve();
  const token = getReconnectToken();
  if (!token) return Promise.resolve();

  joining = (async () => {
    // The pill says "Reconnecting�" and the join modal stays hidden while this runs.
    useConnectionStore.getState().setReconnecting();
    let resumed: Room | undefined;
    try {
      resumed = await client.reconnect(token);
      const pose = await waitForOwnPose(resumed);
      attach(resumed, pose, false);
    } catch (error) {
      console.info("Could not resume the previous session", error);
      clearReconnectToken();
      if (resumed) abandon(resumed);
      useConnectionStore.getState().setIdle();
    }
  })().finally(() => {
    joining = undefined;
  });
  return joining;
}

export async function leaveChurch(): Promise<void> {
  epoch += 1;
  const myEpoch = epoch;
  await new Promise((resolve) => setTimeout(resolve, 0));
  if (myEpoch !== epoch) return;

  await joining;
  const current = room;
  room = undefined;
  setActiveSender(undefined);
  setChatSend(undefined);
  setEmoteSend(undefined);
  setSeatSend(undefined);
  stopOwnEmote?.();
  stopOwnEmote = undefined;
  stopOwnSeat?.();
  stopOwnSeat = undefined;
  setBlockListSend(undefined);
  setReportSend(undefined);
  setFriendRequestSend(undefined);
  setCandleSend(undefined);
  useReportStore.getState().close();
  stopRemotePlayers();
  stopCandleMirror();
  useHiddenPlayersStore.getState().clear();
  clearReconnectToken();
  if (current) await current.leave();
}

// Closing the tab is a normal leave, so the avatar disappears for everyone at once instead of
// lingering for the grace window. (A browser closes the socket with "going away", which the
// server would otherwise treat as a network drop.) `persisted` means the page is only being
// kept in the back/forward cache, so it is not a leave.
if (typeof window !== "undefined") {
  window.addEventListener("pagehide", (event) => {
    if (event.persisted || !room) return;
    clearReconnectToken();
    void room.leave().catch(() => undefined);
  });
}

/**
 * Signs out (Spec 49): leaves the hall, forgets the guest token and ends the session. The next
 * join is a new guest. For shared computers.
 */
export async function signOutAccount(): Promise<void> {
  await leaveChurch();
  clearToken();
  useFriendStore.getState().reset();
  await authSession.signOut();
}
