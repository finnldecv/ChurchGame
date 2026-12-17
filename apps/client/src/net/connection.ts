import { Client, type Room } from "@colyseus/sdk";
import {
  INVALID_TOKEN_MESSAGE,
  MESSAGE,
  ROOM_NAME,
  displayNameSchema,
  positionCorrectionSchema,
  type JoinOptions,
} from "@church/shared";
import { useConnectionStore } from "../stores/connectionStore";
import { usePlayerStore, type SpawnPosition } from "../stores/playerStore";
import { requestGuestToken } from "./api";
import { netConfig } from "./config";
import { storeName } from "./displayName";
import { clearToken, getStoredToken, storeToken } from "./guestToken";
import { setActiveSender } from "./localPose";
import { createMovementSender } from "./movementSender";
import { readOwnSpawn } from "./ownSpawn";
import { startRemotePlayers, stopRemotePlayers } from "./remotePlayers";

const client = new Client(netConfig.serverUrl);

// Give up waiting for our own entry in the room state after this long.
const SPAWN_WAIT_MS = 5000;

// Shown for any network failure or server refusal. Raw messages ("Failed to fetch") mean
// nothing to a visitor; the details go to the console.
const CONNECT_ERROR_MESSAGE =
  "Could not connect to the church. Check your connection and try again.";

let room: Room | undefined;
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

function isInvalidToken(error: unknown): boolean {
  return error instanceof Error && error.message === INVALID_TOKEN_MESSAGE;
}

async function joinWithToken(name: string): Promise<Room> {
  const options: JoinOptions = { token: await ensureToken(), name };
  try {
    return await client.joinOrCreate(ROOM_NAME, options);
  } catch (error) {
    if (!isInvalidToken(error)) throw error;
    // The stored token is old or tampered with: replace it and try once more.
    clearToken();
    return client.joinOrCreate(ROOM_NAME, {
      ...options,
      token: await ensureToken(),
    } satisfies JoinOptions);
  }
}

/** Resolves with our own server-assigned position, waiting for the first state if needed. */
function waitForOwnSpawn(joined: Room): Promise<SpawnPosition> {
  return new Promise((resolve, reject) => {
    const check = () => {
      const spawn = readOwnSpawn(joined.state, joined.sessionId);
      if (!spawn) return false;
      clearTimeout(timer);
      joined.onStateChange.remove(check);
      resolve(spawn);
      return true;
    };
    const timer = setTimeout(() => {
      joined.onStateChange.remove(check);
      reject(new Error("The server did not send your position"));
    }, SPAWN_WAIT_MS);
    if (!check()) joined.onStateChange(check);
  });
}

async function join(rawName: string): Promise<void> {
  const connection = useConnectionStore.getState();
  const name = displayNameSchema.safeParse(rawName);
  if (!name.success) {
    connection.setError(name.error.issues[0]?.message ?? "Enter a valid name");
    return;
  }

  connection.setConnecting();
  let joined: Room | undefined;
  try {
    joined = await joinWithToken(name.data);
    const spawn = await waitForOwnSpawn(joined);
    const active = joined;
    const sender = createMovementSender({ send: (message) => active.send(MESSAGE.move, message) });
    active.onMessage(MESSAGE.positionCorrection, (payload: unknown) => {
      const correction = positionCorrectionSchema.safeParse(payload);
      if (!correction.success) return;
      // Hold our own sends until the body is back, then carry on from there.
      sender.expectPose(correction.data, false);
      usePlayerStore.getState().setCorrection({ ...correction.data });
    });
    active.onLeave(() => {
      if (room === active) room = undefined;
      setActiveSender(undefined);
      stopRemotePlayers();
      usePlayerStore.getState().setSpawn(null);
      usePlayerStore.getState().setCorrection(null);
      useConnectionStore.getState().setIdle();
    });
    room = active;
    storeName(name.data);
    // Spawn first, then connected: Player teleports before input is enabled.
    usePlayerStore.getState().setCorrection(null);
    usePlayerStore.getState().setSpawn(spawn);
    // Sends start once the body has reached the spawn point, flagged as a teleport.
    sender.expectPose(spawn, true);
    setActiveSender(sender);
    startRemotePlayers(active);
    useConnectionStore.getState().setConnected(active.roomId, active.sessionId);
    console.info("joined room", active.roomId, active.sessionId);
  } catch (error) {
    console.error("Failed to join room", error);
    // A half-finished join must not leave a player standing in the room.
    if (joined) void joined.leave().catch(() => undefined);
    useConnectionStore.getState().setError(CONNECT_ERROR_MESSAGE);
  }
}

/** The one entry point for joining: validates the name, joins or creates a room, sets the spawn. */
export function joinChurch(name: string): Promise<void> {
  epoch += 1;
  if (joining) return joining;
  if (room) return Promise.resolve();
  joining = join(name).finally(() => {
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
  stopRemotePlayers();
  if (current) await current.leave();
}
