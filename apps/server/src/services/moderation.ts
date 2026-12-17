import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { config } from "../config";
import { createChatGuard } from "./moderation/chatGuard";
import { loadWordLists } from "./moderation/loadWordLists";
import { createTextFilter } from "./moderation/textFilter";

/** Bundled build: `dist/wordlists`. Source run (tsx, tests): next to the moderation code. */
function wordListDir(): string {
  const candidates = [
    new URL("./wordlists/", import.meta.url),
    new URL("./moderation/wordlists/", import.meta.url),
  ];
  const found = candidates.find((url) => existsSync(fileURLToPath(url)));
  return fileURLToPath(found ?? candidates[0]!);
}

/**
 * The app-wide moderation service, built once at startup. Throws (so the server refuses to
 * start) when an enabled language has no usable word list. Slow mode is read from config on
 * every check, so a later phase can make it a per-room setting without touching the guard.
 */
function createModeration() {
  const lists = loadWordLists(config.MODERATION_LANGUAGES, wordListDir());
  console.info(`moderation active for languages: ${config.MODERATION_LANGUAGES.join(", ")}`);
  return {
    filterText: createTextFilter(lists),
    chatGuard: createChatGuard({ slowModeSeconds: () => config.CHAT_SLOW_MODE_SECONDS }),
  };
}

export const moderation = createModeration();
