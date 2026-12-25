import {
  UNLOCKS,
  itemsForBadges,
  requirementFor,
  type Unlock,
  type UnlockKind,
} from "@church/shared";
import type { ProfileStore } from "./profileStore";
import type { ProgressStore } from "./progressStore";

/** What a player's badges unlock (Spec 52). The server alone decides. */
export interface UnlockService {
  /**
   * Whether this player may use this item. A free item needs no database. A locked one stays
   * locked when the database is missing or fails. Never rejects.
   */
  allows(userId: string, kind: UnlockKind, itemId: string): Promise<boolean>;
  /**
   * Saves the items of the held badges that are not saved yet, and returns every item the player
   * has. Nothing is ever removed. Without a saved look there is nowhere to write yet: the items are
   * still returned, and a later call saves them. Empty without a database; rejects when it fails.
   */
  grant(userId: string): Promise<string[]>;
}

interface Options {
  progress: Pick<ProgressStore, "available" | "badges">;
  profiles: Pick<ProfileStore, "find" | "addUnlockedItems">;
  /** The reward list. Tests give their own; the shipped one is empty. */
  unlocks?: readonly Unlock[];
}

export function createUnlockService({
  progress,
  profiles,
  unlocks = UNLOCKS,
}: Options): UnlockService {
  async function grant(userId: string): Promise<string[]> {
    if (!progress.available()) return [];
    const [badges, { unlockedItems }] = await Promise.all([
      progress.badges(userId),
      profiles.find(userId),
    ]);
    const added = itemsForBadges(
      badges.map((badge) => badge.id),
      unlocks,
    ).filter((item) => !unlockedItems.includes(item));
    if (added.length > 0) await profiles.addUnlockedItems(userId, added);
    return [...unlockedItems, ...added];
  }

  return {
    grant,

    async allows(userId, kind, itemId) {
      if (!requirementFor(kind, itemId, unlocks)) return true;
      try {
        return (await grant(userId)).includes(itemId);
      } catch (error) {
        console.warn(`unlocks not read (${error instanceof Error ? error.name : "error"})`);
        return false;
      }
    },
  };
}
