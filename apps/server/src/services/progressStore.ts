import { utcDayNumber } from "@church/shared";
import { databaseConfigured, getDb } from "./db";

const MS_PER_DAY = 86_400_000;

export interface StoredBadge {
  id: string;
  /** Ms since the epoch, UTC. */
  earnedAt: number;
}

/** Where visits and badges are kept. The service never touches Prisma directly. */
export interface ProgressStore {
  /** False when there is no database to use. */
  available(): boolean;
  /** Records one visit day, making the user row if needed. A day already recorded is kept. */
  addVisit(userId: string, day: number): Promise<void>;
  /** The UTC day numbers this user visited on, in any order. */
  visitDays(userId: string): Promise<number[]>;
  /** Every candle this user has ever lit, expired ones included. */
  candleCount(userId: string): Promise<number>;
  /** Adds the badges the user does not have yet. A held badge keeps its date. */
  addBadges(userId: string, badgeIds: readonly string[], earnedAt: number): Promise<void>;
  /** Earned badges, oldest first. */
  badges(userId: string): Promise<StoredBadge[]>;
}

/** The real store: PostgreSQL through Prisma. */
export function createPrismaProgressStore(): ProgressStore {
  async function client() {
    const pending = getDb();
    if (!pending) throw new Error("no database");
    return pending;
  }

  return {
    available: databaseConfigured,

    async addVisit(userId, day) {
      const db = await client();
      // ON CONFLICT DO NOTHING on both: two joins at once are safe.
      await db.$transaction([
        db.user.createMany({ data: [{ id: userId }], skipDuplicates: true }),
        db.visit.createMany({
          data: [{ userId, date: new Date(day * MS_PER_DAY) }],
          skipDuplicates: true,
        }),
      ]);
    },

    async visitDays(userId) {
      const db = await client();
      const rows = await db.visit.findMany({ where: { userId }, select: { date: true } });
      return rows.map((row) => utcDayNumber(row.date.getTime()));
    },

    async candleCount(userId) {
      const db = await client();
      return db.candle.count({ where: { ownerGuestId: userId } });
    },

    async addBadges(userId, badgeIds, earnedAt) {
      const db = await client();
      await db.badge.createMany({
        data: badgeIds.map((badgeId) => ({ userId, badgeId, earnedAt: new Date(earnedAt) })),
        skipDuplicates: true,
      });
    },

    async badges(userId) {
      const db = await client();
      const rows = await db.badge.findMany({
        where: { userId },
        orderBy: [{ earnedAt: "asc" }, { badgeId: "asc" }],
      });
      return rows.map((row) => ({ id: row.badgeId, earnedAt: row.earnedAt.getTime() }));
    },
  };
}

export interface MemoryProgressStore extends ProgressStore {
  /** Makes every call fail, to test a database that is down. */
  failAll: boolean;
  /** Pretends there is no database. */
  offline: boolean;
  /** Sets how many candles a user has lit (the real store counts candle rows). */
  setCandleCount(userId: string, count: number): void;
}

/** A fake for tests: keeps visits and badges in maps. */
export function createMemoryProgressStore(): MemoryProgressStore {
  const visits = new Map<string, Set<number>>();
  const candles = new Map<string, number>();
  const earned = new Map<string, Map<string, number>>();

  function guard() {
    if (store.failAll) throw new Error("store failed");
  }

  const store: MemoryProgressStore = {
    failAll: false,
    offline: false,
    available: () => !store.offline,
    setCandleCount(userId, count) {
      candles.set(userId, count);
    },
    async addVisit(userId, day) {
      guard();
      visits.set(userId, (visits.get(userId) ?? new Set()).add(day));
    },
    async visitDays(userId) {
      guard();
      return [...(visits.get(userId) ?? [])];
    },
    async candleCount(userId) {
      guard();
      return candles.get(userId) ?? 0;
    },
    async addBadges(userId, badgeIds, earnedAt) {
      guard();
      const held = earned.get(userId) ?? new Map<string, number>();
      for (const id of badgeIds) if (!held.has(id)) held.set(id, earnedAt);
      earned.set(userId, held);
    },
    async badges(userId) {
      guard();
      return [...(earned.get(userId) ?? [])].map(([id, earnedAt]) => ({ id, earnedAt }));
    },
  };
  return store;
}
