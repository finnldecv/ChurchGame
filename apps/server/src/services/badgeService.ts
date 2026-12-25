import { earnedBadgeIds, streakFor, utcDayNumber, type Profile } from "@church/shared";
import type { ProgressStore } from "./progressStore";

/** The part of a profile that comes from coming back: the streak and the badges. */
export type Progress = Pick<Profile, "streak" | "badges">;

/**
 * Visits, streak and badges (Spec 51). The server alone records and awards. Every method rejects
 * when the database fails: the caller logs it and carries on, since play never depends on this.
 */
export interface BadgeService {
  /** Records today's visit, then evaluates. No-op without a database. */
  recordVisit(userId: string): Promise<void>;
  /** Awards whatever is now earned. Safe to run again. No-op without a database. */
  evaluate(userId: string): Promise<void>;
  /** Null when there is no database. */
  read(userId: string): Promise<Progress | null>;
}

interface Options {
  store: ProgressStore;
  /** Clock in ms. Injected so tests control the day. */
  now?: () => number;
  /** Gives the player what their badges unlock (Spec 52). */
  grant?: (userId: string) => Promise<unknown>;
}

export function createBadgeService({ store, now = Date.now, grant }: Options): BadgeService {
  async function streak(userId: string): Promise<number> {
    return streakFor(await store.visitDays(userId), utcDayNumber(now()));
  }

  async function evaluate(userId: string): Promise<void> {
    if (!store.available()) return;
    const [days, candles] = await Promise.all([streak(userId), store.candleCount(userId)]);
    const ids = earnedBadgeIds({ streak: days, candles });
    if (ids.length === 0) return;
    await store.addBadges(userId, ids, now());
    await grant?.(userId);
  }

  return {
    evaluate,

    async recordVisit(userId) {
      if (!store.available()) return;
      await store.addVisit(userId, utcDayNumber(now()));
      await evaluate(userId);
    },

    async read(userId) {
      if (!store.available()) return null;
      const [days, badges] = await Promise.all([streak(userId), store.badges(userId)]);
      return {
        streak: days,
        badges: badges.map(({ id, earnedAt }) => ({
          id,
          earnedAt: new Date(earnedAt).toISOString(),
        })),
      };
    },
  };
}
