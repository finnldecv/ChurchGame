import type { PrismaClient } from "../generated/prisma/client";

// Test only: never import this from a production path.
// Prisma integration tests share one database and Vitest runs files in parallel, so each test
// scope marks its rows with a unique prefix and removes only those rows.

/** True when DATABASE_URL is set (always in CI). Tests use `describe.skipIf(!testDbEnabled)`. */
export const testDbEnabled = Boolean(process.env.DATABASE_URL);

export interface TestDbScope {
  db: PrismaClient;
  /** A per-scope id prefix, e.g. for guest ids and language codes. */
  prefix: string;
  /** `prefix` + suffix. */
  id: (suffix: string) => string;
  /** Deletes only the rows whose owner or key starts with this scope's prefix. */
  cleanup: () => Promise<void>;
}

export async function openTestDb(): Promise<TestDbScope> {
  const { getDb } = await import("./db");
  const pending = getDb();
  if (!pending) throw new Error("DATABASE_URL is not set");
  const db = await pending;
  const prefix = `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  const startsWith = { startsWith: prefix };
  return {
    db,
    prefix,
    id: (suffix) => `${prefix}-${suffix}`,
    cleanup: async () => {
      await db.candle.deleteMany({ where: { ownerGuestId: startsWith } });
      await db.prayerAck.deleteMany({ where: { guestId: startsWith } });
      // Acks of these requests go with them (cascade).
      await db.prayerRequest.deleteMany({ where: { authorGuestId: startsWith } });
      await db.dailyVerse.deleteMany({ where: { language: startsWith } });
      await db.report.deleteMany({ where: { targetGuestId: startsWith } });
    },
  };
}

export async function closeTestDb(): Promise<void> {
  const { closeDb } = await import("./db");
  await closeDb();
}
