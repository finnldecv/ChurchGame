import type { BadgeId } from "./badges";

// What a badge unlocks (Spec 52). Anything not listed is free.

export type UnlockKind = "outfitStyle" | "candleStyle";

export interface Unlock {
  /** An outfit style id or a candle style id. Stored with the player: unique, never reused. */
  itemId: string;
  kind: UnlockKind;
  badgeId: BadgeId;
}

/** Empty until the reward models exist. Add an entry only together with its art. */
export const UNLOCKS: readonly Unlock[] = [];

/** What locks this item, or undefined when it is free. */
export function requirementFor(
  kind: UnlockKind,
  itemId: string,
  unlocks: readonly Unlock[] = UNLOCKS,
): Unlock | undefined {
  return unlocks.find((unlock) => unlock.kind === kind && unlock.itemId === itemId);
}

export function isItemUnlocked(
  kind: UnlockKind,
  itemId: string,
  unlockedItems: readonly string[],
  unlocks: readonly Unlock[] = UNLOCKS,
): boolean {
  return !requirementFor(kind, itemId, unlocks) || unlockedItems.includes(itemId);
}

/** The items these badges give. */
export function itemsForBadges(
  badgeIds: readonly string[],
  unlocks: readonly Unlock[] = UNLOCKS,
): string[] {
  return unlocks.filter((unlock) => badgeIds.includes(unlock.badgeId)).map((u) => u.itemId);
}
