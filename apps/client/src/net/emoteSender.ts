import type { EmoteName } from "@church/shared";

// The only code that sends an emote (invariant 5). `connection.ts` points it at the joined room;
// `ui/` calls `sendEmote`. The server validates, limits and decides; nothing is applied here.

let active: ((emote: EmoteName) => void) | undefined;

export function setEmoteSend(send: ((emote: EmoteName) => void) | undefined): void {
  active = send;
}

/** Asks the server to play `emote` (or stop it, for a held one already playing). False if not joined. */
export function sendEmote(emote: EmoteName): boolean {
  if (!active) return false;
  active(emote);
  return true;
}
