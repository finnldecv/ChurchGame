/** What badges are earned from. */
export interface BadgeProgress {
  streak: number;
  candles: number;
}

/** Ids are stored with the player: keep them stable and never reuse one. */
export const BADGES = [
  { id: "streak-7", label: "7 days in a row", measure: "streak", atLeast: 7 },
  { id: "candles-10", label: "Lit 10 candles", measure: "candles", atLeast: 10 },
] as const satisfies readonly {
  id: string;
  label: string;
  measure: keyof BadgeProgress;
  atLeast: number;
}[];

export type BadgeId = (typeof BADGES)[number]["id"];

export function badgeById(id: string): (typeof BADGES)[number] | undefined {
  return BADGES.find((badge) => badge.id === id);
}

/** The badges this progress is enough for. A badge already awarded stays, whatever this says. */
export function earnedBadgeIds(progress: BadgeProgress): BadgeId[] {
  return BADGES.filter((badge) => progress[badge.measure] >= badge.atLeast).map(
    (badge) => badge.id,
  );
}
