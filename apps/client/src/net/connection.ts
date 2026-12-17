import { Client, type Room } from "@colyseus/sdk";
import { ROOM_NAME } from "@church/shared";
import { useConnectionStore } from "../stores/connectionStore";
import { netConfig } from "./config";

const client = new Client(netConfig.serverUrl);

let room: Room | undefined;
let joining: Promise<void> | undefined;
// Bumped by every connect/disconnect call so a disconnect that is immediately
// followed by a connect (React StrictMode's mount/unmount/mount) cancels itself.
let epoch = 0;

async function join(): Promise<void> {
  useConnectionStore.getState().setConnecting();
  try {
    const joined = await client.joinOrCreate(ROOM_NAME);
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
