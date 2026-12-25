import { randomUUID } from "node:crypto";
import type { FriendshipStatus } from "@church/shared";
import { databaseConfigured, getDb } from "./db";

/** One row per pair: `userLowId` sorts before `userHighId`. */
export interface FriendshipRecord {
  id: string;
  userLowId: string;
  userHighId: string;
  requestedById: string;
  status: FriendshipStatus;
}

/** A row as one of the two sees it. */
export interface FriendshipView extends FriendshipRecord {
  otherId: string;
  otherName: string | null;
}

/** Where friendships are kept. The service never touches Prisma directly. */
export interface FriendStore {
  /** False when there is no database to use. */
  available(): boolean;
  /** Every row the user is part of, oldest first. */
  listFor(userId: string): Promise<FriendshipView[]>;
  findById(id: string): Promise<FriendshipRecord | null>;
  /** A new pending row. Null when the pair already has one. */
  create(row: Omit<FriendshipRecord, "id" | "status">): Promise<FriendshipRecord | null>;
  accept(id: string): Promise<void>;
  delete(id: string): Promise<void>;
}

/** The pair in the order the table keeps it. */
export function orderedPair(a: string, b: string): { userLowId: string; userHighId: string } {
  return a < b ? { userLowId: a, userHighId: b } : { userLowId: b, userHighId: a };
}

function toRecord(row: {
  id: string;
  userLowId: string;
  userHighId: string;
  requestedById: string;
  status: string;
}): FriendshipRecord {
  return {
    id: row.id,
    userLowId: row.userLowId,
    userHighId: row.userHighId,
    requestedById: row.requestedById,
    status: row.status === "accepted" ? "accepted" : "pending",
  };
}

/** The real store: PostgreSQL through Prisma. */
export function createPrismaFriendStore(): FriendStore {
  async function client() {
    const pending = getDb();
    if (!pending) throw new Error("no database");
    return pending;
  }

  return {
    available: databaseConfigured,

    async listFor(userId) {
      const db = await client();
      const name = { select: { displayName: true } } as const;
      const rows = await db.friendship.findMany({
        where: { OR: [{ userLowId: userId }, { userHighId: userId }] },
        include: { userLow: name, userHigh: name },
        orderBy: { createdAt: "asc" },
      });
      return rows.map((row) => {
        const low = row.userLowId === userId;
        return {
          ...toRecord(row),
          otherId: low ? row.userHighId : row.userLowId,
          otherName: (low ? row.userHigh : row.userLow).displayName,
        };
      });
    },

    async findById(id) {
      const db = await client();
      const row = await db.friendship.findUnique({ where: { id } });
      return row ? toRecord(row) : null;
    },

    async create(row) {
      const db = await client();
      // ON CONFLICT DO NOTHING on the unique pair: two requests at once make one row.
      const made = await db.friendship.createManyAndReturn({ data: [row], skipDuplicates: true });
      return made[0] ? toRecord(made[0]) : null;
    },

    async accept(id) {
      const db = await client();
      await db.friendship.updateMany({ where: { id }, data: { status: "accepted" } });
    },

    async delete(id) {
      const db = await client();
      await db.friendship.deleteMany({ where: { id } });
    },
  };
}

export interface MemoryFriendStore extends FriendStore {
  readonly records: readonly FriendshipRecord[];
  /** Makes every call fail, to test a database that is down. */
  failAll: boolean;
  /** Pretends there is no database. */
  offline: boolean;
  setName(userId: string, name: string): void;
  /** Puts a row in directly, to set up a long list. */
  seed(requestedById: string, otherId: string, status: FriendshipStatus): Promise<void>;
}

/** A fake for tests: keeps friendships in an array. */
export function createMemoryFriendStore(): MemoryFriendStore {
  let records: FriendshipRecord[] = [];
  const names = new Map<string, string>();
  const byId = (id: string) => records.find((row) => row.id === id);

  function guard() {
    if (store.failAll) throw new Error("store failed");
  }

  const store: MemoryFriendStore = {
    get records() {
      return records;
    },
    failAll: false,
    offline: false,
    available: () => !store.offline,
    setName: (userId, name) => void names.set(userId, name),
    async seed(requestedById, otherId, status) {
      const row = await store.create({ ...orderedPair(requestedById, otherId), requestedById });
      if (row && status === "accepted") await store.accept(row.id);
    },
    async listFor(userId) {
      guard();
      return records
        .filter((row) => row.userLowId === userId || row.userHighId === userId)
        .map((row) => {
          const otherId = row.userLowId === userId ? row.userHighId : row.userLowId;
          return { ...row, otherId, otherName: names.get(otherId) ?? null };
        });
    },
    async findById(id) {
      guard();
      const row = byId(id);
      return row ? { ...row } : null;
    },
    // No await between a check and its write: the same atomicity the database gives.
    async create(row) {
      guard();
      const taken = records.some(
        (other) => other.userLowId === row.userLowId && other.userHighId === row.userHighId,
      );
      if (taken) return null;
      const made: FriendshipRecord = { ...row, id: randomUUID(), status: "pending" };
      records.push(made);
      return { ...made };
    },
    async accept(id) {
      guard();
      const row = byId(id);
      if (row) row.status = "accepted";
    },
    async delete(id) {
      guard();
      records = records.filter((row) => row.id !== id);
    },
  };
  return store;
}
