import type { PrismaClient } from "../generated/prisma/client";

// Test only: never import this from a production path.
// Prisma integration tests share one database and Vitest runs files in parallel, so each test
// scope marks its rows with a unique prefix and removes only those rows.

/** True when TEST_DATABASE_URL is set (always in CI; testSetup.ts copies it to DATABASE_URL). Tests use `describe.skipIf(!testDbEnabled)`. */
export const testDbEnabled = Boolean(process.env.DATABASE_URL);

export interface TestDbScope {
  db: PrismaClient;
  /** A per-scope id prefix, e.g. for guest ids and language codes. */
  prefix: string;
  /** `prefix` + suffix. */
  id: (suffix: string) => string;
  /** Makes the guest user rows for these suffixes: other rows have foreign keys to them. */
  users: (...suffixes: string[]) => Promise<void>;
  /** Deletes only the rows whose owner or key starts with this scope's prefix. */
  cleanup: () => Promise<void>;
}

export async function openTestDb(): Promise<TestDbScope> {
  const { getDb } = await import("./db");
  const pending = getDb();
  if (!pending) throw new Error("TEST_DATABASE_URL is not set");
  const db = await pending;
  const prefix = `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  const startsWith = { startsWith: prefix };
  return {
    db,
    prefix,
    id: (suffix) => `${prefix}-${suffix}`,
    users: async (...suffixes) => {
      await db.user.createMany({ data: suffixes.map((s) => ({ id: `${prefix}-${s}` })) });
    },
    cleanup: async () => {
      await db.candle.deleteMany({ where: { ownerGuestId: startsWith } });
      await db.prayerAck.deleteMany({ where: { guestId: startsWith } });
      // Acks of these requests go with them (cascade).
      await db.prayerRequest.deleteMany({ where: { authorGuestId: startsWith } });
      await db.dailyVerse.deleteMany({ where: { language: startsWith } });
      await db.report.deleteMany({ where: { targetGuestId: startsWith } });
      // Last: the rows above refer to users. Accounts made by a test have a random id.
      await db.user.deleteMany({
        where: { OR: [{ id: startsWith }, { authProviderId: startsWith }] },
      });
    },
  };
}

export async function closeTestDb(): Promise<void> {
  const { closeDb } = await import("./db");
  await closeDb();
}
