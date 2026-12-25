import { randomUUID } from "node:crypto";
import { databaseConfigured, getDb } from "./db";

/** A player as the server needs them. `authProviderId` is null for a guest. */
export interface UserRecord {
  id: string;
  authProviderId: string | null;
  role: string;
  /** Ms since the epoch, or null. */
  bannedUntil: number | null;
}

/** Where users are kept. The service never touches Prisma directly. */
export interface UserStore {
  /** False when there is no database to use. */
  available(): boolean;
  findById(id: string): Promise<UserRecord | null>;
  findByAuthId(authId: string): Promise<UserRecord | null>;
  /** Makes the guest row for `id` if there is none. An existing row is not changed. */
  ensure(id: string): Promise<void>;
  /**
   * Puts `authId` on the row `id` only if that row is still a guest. Null when nothing changed:
   * the row is already linked, or `authId` is already on another row.
   */
  linkGuest(id: string, authId: string): Promise<UserRecord | null>;
  /** A new row for an account. Null when `authId` already has one. */
  createAccount(authId: string): Promise<UserRecord | null>;
}

/** Prisma's "unique constraint failed". */
function isTaken(error: unknown): boolean {
  return (error as { code?: unknown } | null)?.code === "P2002";
}

/** The real store: PostgreSQL through Prisma. */
export function createPrismaUserStore(): UserStore {
  async function client() {
    const pending = getDb();
    if (!pending) throw new Error("no database");
    return pending;
  }

  function toRecord(row: {
    id: string;
    authProviderId: string | null;
    role: string;
    bannedUntil: Date | null;
  }): UserRecord {
    return {
      id: row.id,
      authProviderId: row.authProviderId,
      role: row.role,
      bannedUntil: row.bannedUntil?.getTime() ?? null,
    };
  }

  return {
    available: databaseConfigured,

    async findById(id) {
      const db = await client();
      const row = await db.user.findUnique({ where: { id } });
      return row ? toRecord(row) : null;
    },

    async findByAuthId(authId) {
      const db = await client();
      const row = await db.user.findUnique({ where: { authProviderId: authId } });
      return row ? toRecord(row) : null;
    },

    async ensure(id) {
      const db = await client();
      // ON CONFLICT DO NOTHING: two joins at once are safe.
      await db.user.createMany({ data: [{ id }], skipDuplicates: true });
    },

    async linkGuest(id, authId) {
      const db = await client();
      try {
        // One statement, so a row is never taken over once it is linked.
        const result = await db.user.updateMany({
          where: { id, authProviderId: null },
          data: { authProviderId: authId },
        });
        if (result.count === 0) return null;
      } catch (error) {
        if (isTaken(error)) return null;
        throw error;
      }
      return toRecord(await db.user.findUniqueOrThrow({ where: { id } }));
    },

    async createAccount(authId) {
      const db = await client();
      try {
        return toRecord(await db.user.create({ data: { authProviderId: authId } }));
      } catch (error) {
        if (isTaken(error)) return null;
        throw error;
      }
    },
  };
}

export interface MemoryUserStore extends UserStore {
  readonly records: readonly UserRecord[];
  /** Makes every call fail, to test a database that is down. */
  failAll: boolean;
  /** Pretends there is no database. */
  offline: boolean;
  /** Bans a row, as a moderator would (Phase 7). */
  ban(id: string, until: number): void;
}

/** A fake for tests: keeps users in an array. */
export function createMemoryUserStore(): MemoryUserStore {
  const records: UserRecord[] = [];
  const byId = (id: string) => records.find((row) => row.id === id);
  const byAuth = (authId: string) => records.find((row) => row.authProviderId === authId);
  const copy = (row: UserRecord | undefined) => (row ? { ...row } : null);

  function guard() {
    if (store.failAll) throw new Error("store failed");
  }

  function insert(id: string, authProviderId: string | null): UserRecord {
    const row = { id, authProviderId, role: "user", bannedUntil: null };
    records.push(row);
    return row;
  }

  const store: MemoryUserStore = {
    records,
    failAll: false,
    offline: false,
    available: () => !store.offline,
    ban(id, until) {
      const row = byId(id);
      if (row) row.bannedUntil = until;
    },
    async findById(id) {
      guard();
      return copy(byId(id));
    },
    async findByAuthId(authId) {
      guard();
      return copy(byAuth(authId));
    },
    // No await between a check and its write: the same atomicity the database gives.
    async ensure(id) {
      guard();
      if (!byId(id)) insert(id, null);
    },
    async linkGuest(id, authId) {
      guard();
      const row = byId(id);
      if (!row || row.authProviderId !== null || byAuth(authId)) return null;
      row.authProviderId = authId;
      return { ...row };
    },
    async createAccount(authId) {
      guard();
      return byAuth(authId) ? null : { ...insert(randomUUID(), authId) };
    },
  };
  return store;
}
