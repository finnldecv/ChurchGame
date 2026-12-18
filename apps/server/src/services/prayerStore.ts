import type { PrayerRequestStatus } from "@church/shared";
import { databaseConfigured, getDb } from "./db";

/** A prayer request as it is kept. `createdAt` is ms since the epoch (UTC). */
export interface StoredPrayerRequest {
  id: string;
  authorGuestId: string;
  /** The FILTERED text (invariant 2). */
  text: string;
  status: PrayerRequestStatus;
  prayedCount: number;
  createdAt: number;
}

export interface PrayerListEntry {
  request: StoredPrayerRequest;
  /** Whether the viewer already pressed "I prayed for this". */
  prayedByMe: boolean;
}

/** Where the next page starts: strictly after this (createdAt, id) in newest-first order. */
export interface PrayerCursor {
  createdAt: number;
  id: string;
}

export interface PrayerListQuery {
  viewerGuestId: string;
  after?: PrayerCursor;
  /** Most rows to return. */
  limit: number;
}

/** The outcome of pressing "I prayed for this" in the store. `null` means the request is gone. */
export interface AckResult {
  /** False when this guest had already prayed for it. */
  added: boolean;
  prayedCount: number;
}

/** Where prayer requests are kept. The service never touches Prisma directly. */
export interface PrayerStore {
  /** False when there is no database to use. */
  available(): boolean;
  /** Writes one request. Rejects when the write fails. */
  create(request: StoredPrayerRequest): Promise<void>;
  get(id: string): Promise<StoredPrayerRequest | null>;
  /**
   * Newest first (then by id, descending). Returns every `approved` request and the viewer's own
   * `pending` ones, and nothing else.
   */
  list(query: PrayerListQuery): Promise<PrayerListEntry[]>;
  /** How many requests the guest made at or after `since` (ms), whatever their status. */
  countSince(guestId: string, since: number): Promise<number>;
  /**
   * One transaction: insert the ack and increment `prayedCount`. A second ack by the same guest
   * changes nothing. Returns null when the request does not exist (any more).
   */
  addAck(requestId: string, guestId: string): Promise<AckResult | null>;
  /** Deletes the request (and its acks) only if `authorGuestId` wrote it. True when a row went. */
  delete(requestId: string, authorGuestId: string): Promise<boolean>;
}

function isStatus(value: string): value is PrayerRequestStatus {
  return value === "pending" || value === "approved" || value === "rejected";
}

/** The real store: PostgreSQL through Prisma. */
export function createPrismaPrayerStore(): PrayerStore {
  async function client() {
    const pending = getDb();
    if (!pending) throw new Error("no database");
    return pending;
  }

  function toStored(row: {
    id: string;
    authorGuestId: string;
    text: string;
    status: string;
    prayedCount: number;
    createdAt: Date;
  }): StoredPrayerRequest {
    return {
      id: row.id,
      authorGuestId: row.authorGuestId,
      text: row.text,
      // An unknown value in the table is treated as held back, never shown.
      status: isStatus(row.status) ? row.status : "rejected",
      prayedCount: row.prayedCount,
      createdAt: row.createdAt.getTime(),
    };
  }

  return {
    available: databaseConfigured,

    async create(request) {
      const db = await client();
      await db.prayerRequest.create({
        data: {
          id: request.id,
          authorGuestId: request.authorGuestId,
          text: request.text,
          status: request.status,
          prayedCount: request.prayedCount,
          createdAt: new Date(request.createdAt),
        },
      });
    },

    async get(id) {
      const db = await client();
      const row = await db.prayerRequest.findUnique({ where: { id } });
      return row ? toStored(row) : null;
    },

    async list({ viewerGuestId, after, limit }) {
      const db = await client();
      const visible = {
        OR: [{ status: "approved" }, { status: "pending", authorGuestId: viewerGuestId }],
      };
      const where = after
        ? {
            AND: [
              visible,
              {
                OR: [
                  { createdAt: { lt: new Date(after.createdAt) } },
                  { createdAt: new Date(after.createdAt), id: { lt: after.id } },
                ],
              },
            ],
          }
        : visible;
      const rows = await db.prayerRequest.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: limit,
        include: { acks: { where: { guestId: viewerGuestId }, select: { guestId: true } } },
      });
      return rows.map((row) => ({ request: toStored(row), prayedByMe: row.acks.length > 0 }));
    },

    async countSince(guestId, since) {
      const db = await client();
      return db.prayerRequest.count({
        where: { authorGuestId: guestId, createdAt: { gte: new Date(since) } },
      });
    },

    async addAck(requestId, guestId) {
      const db = await client();
      try {
        return await db.$transaction(async (tx) => {
          // ON CONFLICT DO NOTHING: the primary key (requestId, guestId) makes a repeat a no-op.
          const inserted = await tx.prayerAck.createMany({
            data: [{ requestId, guestId }],
            skipDuplicates: true,
          });
          const added = inserted.count === 1;
          // Increment in the database, never read-then-write.
          if (added) {
            await tx.prayerRequest.update({
              where: { id: requestId },
              data: { prayedCount: { increment: 1 } },
            });
          }
          const row = await tx.prayerRequest.findUniqueOrThrow({
            where: { id: requestId },
            select: { prayedCount: true },
          });
          return { added, prayedCount: row.prayedCount };
        });
      } catch (error) {
        // P2003: foreign key (the request was deleted). P2025: the row vanished in the transaction.
        const code = (error as { code?: unknown } | null)?.code;
        if (code === "P2003" || code === "P2025") return null;
        throw error;
      }
    },

    async delete(requestId, authorGuestId) {
      const db = await client();
      // The cascade removes the acks.
      const result = await db.prayerRequest.deleteMany({
        where: { id: requestId, authorGuestId },
      });
      return result.count > 0;
    },
  };
}

export interface MemoryPrayerStore extends PrayerStore {
  /** Every request kept, in insertion order. */
  readonly records: readonly StoredPrayerRequest[];
  /** Number of acks kept for a request. */
  ackCount(requestId: string): number;
  /** Makes every call fail, to test the failure path. */
  failAll: boolean;
  /** Pretends there is no database. */
  offline: boolean;
  /** Changes the status of a request, as a moderator would (Phase 7). */
  setStatus(id: string, status: PrayerRequestStatus): void;
}

/** A fake for tests: keeps everything in memory. */
export function createMemoryPrayerStore(): MemoryPrayerStore {
  const records: StoredPrayerRequest[] = [];
  const acks = new Map<string, Set<string>>();

  function guard() {
    if (store.failAll) throw new Error("store failed");
  }

  const store: MemoryPrayerStore = {
    records,
    failAll: false,
    offline: false,
    available: () => !store.offline,
    ackCount: (requestId) => acks.get(requestId)?.size ?? 0,
    setStatus(id, status) {
      const row = records.find((r) => r.id === id);
      if (row) row.status = status;
    },

    async create(request) {
      guard();
      records.push({ ...request });
    },

    async get(id) {
      guard();
      const row = records.find((r) => r.id === id);
      return row ? { ...row } : null;
    },

    async list({ viewerGuestId, after, limit }) {
      guard();
      return records
        .filter(
          (r) =>
            r.status === "approved" ||
            (r.status === "pending" && r.authorGuestId === viewerGuestId),
        )
        .filter(
          (r) =>
            !after ||
            r.createdAt < after.createdAt ||
            (r.createdAt === after.createdAt && r.id < after.id),
        )
        .sort((a, b) => b.createdAt - a.createdAt || (a.id < b.id ? 1 : a.id > b.id ? -1 : 0))
        .slice(0, limit)
        .map((r) => ({
          request: { ...r },
          prayedByMe: acks.get(r.id)?.has(viewerGuestId) ?? false,
        }));
    },

    async countSince(guestId, since) {
      guard();
      return records.filter((r) => r.authorGuestId === guestId && r.createdAt >= since).length;
    },

    async addAck(requestId, guestId) {
      guard();
      const row = records.find((r) => r.id === requestId);
      if (!row) return null;
      const set = acks.get(requestId) ?? new Set<string>();
      acks.set(requestId, set);
      // No await between the check and the writes: the same atomicity the transaction gives.
      if (set.has(guestId)) return { added: false, prayedCount: row.prayedCount };
      set.add(guestId);
      row.prayedCount += 1;
      return { added: true, prayedCount: row.prayedCount };
    },

    async delete(requestId, authorGuestId) {
      guard();
      const index = records.findIndex(
        (r) => r.id === requestId && r.authorGuestId === authorGuestId,
      );
      if (index === -1) return false;
      records.splice(index, 1);
      acks.delete(requestId);
      return true;
    },
  };
  return store;
}
