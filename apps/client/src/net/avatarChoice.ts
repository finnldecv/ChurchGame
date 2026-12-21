import {
  AVATAR_STORAGE_KEY,
  DEFAULT_AVATAR,
  bodyPresetIdSchema,
  outfitColorIdSchema,
  outfitStyleIdSchema,
  type Avatar,
} from "@church/shared";

type AvatarStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

const VERSION = 1;

function defaultStorage(): AvatarStorage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined; // storage blocked (privacy settings)
  }
}

/**
 * The remembered avatar. Each field is checked on its own, so one stale id (the palette changed)
 * does not throw away the other. Anything unreadable gives the default. Never throws.
 */
export function readSavedAvatar(storage: AvatarStorage | undefined = defaultStorage()): Avatar {
  try {
    const raw = storage?.getItem(AVATAR_STORAGE_KEY);
    if (raw == null) return DEFAULT_AVATAR;
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null) return DEFAULT_AVATAR;
    const record = value as Record<string, unknown>;
    if (record.v !== VERSION) return DEFAULT_AVATAR;
    const body = bodyPresetIdSchema.safeParse(record.bodyPreset);
    const color = outfitColorIdSchema.safeParse(record.outfitColor);
    const style = outfitStyleIdSchema.safeParse(record.outfitStyle);
    return {
      bodyPreset: body.success ? body.data : DEFAULT_AVATAR.bodyPreset,
      outfitColor: color.success ? color.data : DEFAULT_AVATAR.outfitColor,
      outfitStyle: style.success ? style.data : DEFAULT_AVATAR.outfitStyle,
    };
  } catch {
    return DEFAULT_AVATAR;
  }
}

/** Remembers an avatar the server accepted. A broken storage only costs the memory. */
export function saveAvatar(
  avatar: Avatar,
  storage: AvatarStorage | undefined = defaultStorage(),
): void {
  try {
    const value = {
      v: VERSION,
      bodyPreset: avatar.bodyPreset,
      outfitColor: avatar.outfitColor,
      outfitStyle: avatar.outfitStyle,
    };
    storage?.setItem(AVATAR_STORAGE_KEY, JSON.stringify(value));
  } catch {
    console.warn("Could not save the avatar choice on this device");
  }
}

export function clearSavedAvatar(storage: AvatarStorage | undefined = defaultStorage()): void {
  try {
    storage?.removeItem(AVATAR_STORAGE_KEY);
  } catch {
    console.warn("Could not clear the saved avatar choice");
  }
}
