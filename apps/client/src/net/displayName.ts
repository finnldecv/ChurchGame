import { DISPLAY_NAME_STORAGE_KEY, displayNameSchema } from "@church/shared";

type NameStorage = Pick<Storage, "getItem" | "setItem">;

function defaultStorage(): NameStorage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined; // storage blocked (privacy settings)
  }
}

/** The remembered name, or null if missing, invalid or storage is unavailable. */
export function getStoredName(storage: NameStorage | undefined = defaultStorage()): string | null {
  try {
    const raw = storage?.getItem(DISPLAY_NAME_STORAGE_KEY);
    if (raw == null) return null;
    const parsed = displayNameSchema.safeParse(raw);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** Remembers a name for next time. Invalid names are not stored. */
export function storeName(name: string, storage: NameStorage | undefined = defaultStorage()): void {
  const parsed = displayNameSchema.safeParse(name);
  if (!parsed.success) return;
  try {
    storage?.setItem(DISPLAY_NAME_STORAGE_KEY, parsed.data);
  } catch {
    // Storage full or blocked: the name only lasts for this visit.
  }
}
