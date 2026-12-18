import { databaseConfigured, getDb } from "./db";

/** One verse of the rotating list. */
export interface StoredVerse {
  reference: string;
  text: string;
}

/** Where the daily verses are kept. The service never touches Prisma directly. */
export interface VerseStore {
  /** False when there is no database to use. */
  available(): boolean;
  /** Every verse of a language, ordered by `position`. Empty when the language has none. Rejects on failure. */
  list(language: string): Promise<StoredVerse[]>;
}

/** The real store: PostgreSQL through Prisma. Read-only. */
export function createPrismaVerseStore(): VerseStore {
  return {
    available: databaseConfigured,
    async list(language) {
      const pending = getDb();
      if (!pending) throw new Error("no database");
      const db = await pending;
      const rows = await db.dailyVerse.findMany({
        where: { language },
        orderBy: { position: "asc" },
        select: { reference: true, text: true },
      });
      return rows;
    },
  };
}

export interface MemoryVerseStore extends VerseStore {
  /** Replaces the verses of a language. Their order is their position. */
  set(language: string, verses: StoredVerse[]): void;
  /** Number of `list` calls so far, to check the cache. */
  readonly reads: number;
  /** Makes `list` reject, to test the failure path. */
  failAll: boolean;
  /** Pretends there is no database. */
  offline: boolean;
}

/** A fake for tests: keeps everything in memory. */
export function createMemoryVerseStore(): MemoryVerseStore {
  const byLanguage = new Map<string, StoredVerse[]>();
  const store: MemoryVerseStore = {
    reads: 0,
    failAll: false,
    offline: false,
    available: () => !store.offline,
    set(language, verses) {
      byLanguage.set(
        language,
        verses.map((verse) => ({ ...verse })),
      );
    },
    async list(language) {
      (store as { reads: number }).reads += 1;
      if (store.failAll || store.offline) throw new Error("store failed");
      return (byLanguage.get(language) ?? []).map((verse) => ({ ...verse }));
    },
  };
  return store;
}
