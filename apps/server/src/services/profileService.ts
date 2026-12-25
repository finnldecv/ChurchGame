import { avatarFromStored, type Avatar, type Profile } from "@church/shared";
import type { ProfileStore } from "./profileStore";

/** A profile without `isAccount`, which only the request knows. */
export type SavedProfile = Omit<Profile, "isAccount">;

export interface ProfileService {
  /** Remembers the name and look of an accepted join. No-op without a database. */
  save(userId: string, displayName: string, avatar: Avatar): Promise<void>;
  /** Null when there is no database. Throws when it does not answer. */
  read(userId: string): Promise<SavedProfile | null>;
}

export function createProfileService({ store }: { store: ProfileStore }): ProfileService {
  return {
    async save(userId, displayName, avatar) {
      if (store.available()) await store.save(userId, displayName, avatar);
    },

    async read(userId) {
      if (!store.available()) return null;
      const { displayName, avatar, unlockedItems } = await store.find(userId);
      return { displayName, unlockedItems, avatar: avatar && avatarFromStored(avatar) };
    },
  };
}
