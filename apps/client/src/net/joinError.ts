import { INVALID_AVATAR_MESSAGE, NAME_NOT_ALLOWED_MESSAGE } from "@church/shared";

// Shown for any network failure or server refusal. Raw messages ("Failed to fetch") mean
// nothing to a visitor; the details go to the console.
export const CONNECT_ERROR_MESSAGE =
  "Could not connect to the church. Check your connection and try again.";

/** The server refused the name (word filter). The client only maps the code; it has no list. */
export const NAME_NOT_ALLOWED_TEXT = "That name can't be used. Please choose another.";

/** The server refused the avatar (only a modified client sends one it does not know). */
export const INVALID_AVATAR_TEXT = "That look can't be used. Please choose another.";

/** The fixed, friendly line for a failed join. Never echoes text from the server. */
export function joinErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message === NAME_NOT_ALLOWED_MESSAGE) {
    return NAME_NOT_ALLOWED_TEXT;
  }
  if (error instanceof Error && error.message === INVALID_AVATAR_MESSAGE) {
    return INVALID_AVATAR_TEXT;
  }
  return CONNECT_ERROR_MESSAGE;
}
