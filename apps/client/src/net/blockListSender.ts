import type { BlockEntry } from "@church/shared";

// The only code that sends the block list (invariant 5). `connection.ts` points it at the joined
// room; stores call `sendBlockList`. The message replaces the server's copy, so it is safe to
// repeat.

let active: ((entries: BlockEntry[]) => void) | undefined;

export function setBlockListSend(send: ((entries: BlockEntry[]) => void) | undefined): void {
  active = send;
}

/** Sends the whole list. False when not joined (the saved copy is sent after the next join). */
export function sendBlockList(entries: readonly BlockEntry[]): boolean {
  if (!active) return false;
  active(entries.map(({ key, mode }) => ({ key, mode })));
  return true;
}
