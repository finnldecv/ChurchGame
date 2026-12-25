import {
  CANDLE_STYLES,
  OUTFIT_STYLES,
  UNLOCKS,
  badgeById,
  isItemUnlocked,
  requirementFor,
  type Unlock,
  type UnlockKind,
} from "@church/shared";

export interface UnlockChoice {
  id: string;
  label: string;
  /** Set while the choice is locked: "Earn: <badge label>". */
  lockedNote?: string;
}

/** True when something of this kind must be earned, so the player's unlocked items matter. */
export function hasRewards(kind: UnlockKind, unlocks: readonly Unlock[] = UNLOCKS): boolean {
  return unlocks.some((unlock) => unlock.kind === kind);
}

/** The choices of one kind, with the locked ones marked. The server decides; this only shows it. */
export function unlockChoices(
  kind: UnlockKind,
  options: readonly { id: string; label: string }[],
  unlockedItems: readonly string[],
  unlocks: readonly Unlock[] = UNLOCKS,
): UnlockChoice[] {
  return options.map(({ id, label }) => {
    if (isItemUnlocked(kind, id, unlockedItems, unlocks)) return { id, label };
    const badge = badgeById(requirementFor(kind, id, unlocks)!.badgeId);
    return { id, label, lockedNote: `Earn: ${badge?.label ?? "a badge"}` };
  });
}

/** The name of an unlocked item, or undefined for one this version does not know. */
export function itemLabel(itemId: string): string | undefined {
  return [...OUTFIT_STYLES, ...CANDLE_STYLES].find((item) => item.id === itemId)?.label;
}
