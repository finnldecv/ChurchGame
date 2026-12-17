// The only code that sends chat (invariant 5). `connection.ts` points it at the joined room;
// `ui/` calls `sendChat`. The server cleans, limits and filters; this only trims.

let active: ((text: string) => void) | undefined;

export function setChatSend(send: ((text: string) => void) | undefined): void {
  active = send;
}

/** Sends `text` to the room. False (nothing sent) when empty after trimming or not joined. */
export function sendChat(text: string): boolean {
  const trimmed = text.trim();
  if (trimmed === "" || !active) return false;
  active(trimmed);
  return true;
}
