import { Client, type Room } from "@colyseus/sdk";
import { INVALID_TOKEN_MESSAGE, ROOM_NAME, type JoinOptions } from "@church/shared";
import { useConnectionStore } from "../stores/connectionStore";
import { requestGuestToken } from "./api";
import { netConfig } from "./config";
import { clearToken, getStoredToken, storeToken } from "./guestToken";

const client = new Client(netConfig.serverUrl);

let room: Room | undefined;
let joining: Promise<void> | undefined;
// Bumped by every connect/disconnect call so a disconnect that is immediately
// followed by a connect (React StrictMode's mount/unmount/mount) cancels itself.
let epoch = 0;

// Placeholder until Spec 11 supplies the real display name.
const PLACEHOLDER_NAME = "Guest";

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

async function joinWithToken(): Promise<Room> {
  const options: JoinOptions = { token: await ensureToken(), name: PLACEHOLDER_NAME };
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

async function join(): Promise<void> {
  useConnectionStore.getState().setConnecting();
  try {
    const joined = await joinWithToken();
    joined.onLeave(() => {
      if (room === joined) room = undefined;
      useConnectionStore.getState().setIdle();
    });
    room = joined;
    useConnectionStore.getState().setConnected(joined.roomId, joined.sessionId);
    console.info("joined room", joined.roomId, joined.sessionId);
  } catch (error) {
    console.error("Failed to join room", error);
    useConnectionStore
      .getState()
      .setError(error instanceof Error ? error.message : "Could not connect to server");
  }
}

export function connectToChurch(): Promise<void> {
  epoch += 1;
  if (joining) return joining;
  if (room) return Promise.resolve();
  joining = join().finally(() => {
    joining = undefined;
  });
  return joining;
}

export async function disconnectFromChurch(): Promise<void> {
  epoch += 1;
  const myEpoch = epoch;
  await new Promise((resolve) => setTimeout(resolve, 0));
  if (myEpoch !== epoch) return;

  await joining;
  const current = room;
  room = undefined;
  if (current) await current.leave();
}
