import { databaseConfigured, getDb } from "./db";

/** A candle as it is kept. Times are ms since the epoch (UTC). */
export interface StoredCandle {
  id: string;
  ownerGuestId: string;
  ownerName: string;
  slotId: string;
  /** The FILTERED intention, or null when there is none. Private ones are kept here, never sent. */
  intention: string | null;
  isPublic: boolean;
  /** A candle style id; a removed one may still be in the database. */
  styleId: string;
  litAt: number;
  expiresAt: number;
}

/** Where candles are kept. The service never touches Prisma directly. */
export interface CandleStore {
  /** False when there is no database to use. */
  available(): boolean;
  /** Writes one candle. Rejects when the write fails. */
  insert(candle: StoredCandle): Promise<void>;
  /** Every candle whose `expiresAt` is after `now`. Expired rows stay in the table, unreturned. */
  loadActive(now: number): Promise<StoredCandle[]>;
}

/** The real store: PostgreSQL through Prisma. */
export function createPrismaCandleStore(): CandleStore {
  async function client() {
    const pending = getDb();
    if (!pending) throw new Error("no database");
    return pending;
  }
  return {
    available: databaseConfigured,
    async insert(candle) {
      const db = await client();
      await db.candle.create({
        data: {
          id: candle.id,
          ownerGuestId: candle.ownerGuestId,
          ownerName: candle.ownerName,
          slotId: candle.slotId,
          intention: candle.intention,
          isPublic: candle.isPublic,
          styleId: candle.styleId,
          litAt: new Date(candle.litAt),
          expiresAt: new Date(candle.expiresAt),
        },
      });
    },
    async loadActive(now) {
      const db = await client();
      const rows = await db.candle.findMany({
        where: { expiresAt: { gt: new Date(now) } },
        orderBy: [{ slotId: "asc" }, { litAt: "asc" }],
      });
      return rows.map((row) => ({
        id: row.id,
        ownerGuestId: row.ownerGuestId,
        ownerName: row.ownerName,
        slotId: row.slotId,
        intention: row.intention,
        isPublic: row.isPublic,
        styleId: row.styleId,
        litAt: row.litAt.getTime(),
        expiresAt: row.expiresAt.getTime(),
      }));
    },
  };
}

export interface MemoryCandleStore extends CandleStore {
  /** Every row ever written, expired ones included. */
  readonly records: readonly StoredCandle[];
  /** Makes writes fail, to test the failure path. */
  failWrites: boolean;
  /** Makes loading fail. */
  failLoads: boolean;
  /** Pretends there is no database. */
  offline: boolean;
}

/** A fake for tests: keeps candles in an array. */
export function createMemoryCandleStore(): MemoryCandleStore {
  const records: StoredCandle[] = [];
  const store: MemoryCandleStore = {
    records,
    failWrites: false,
    failLoads: false,
    offline: false,
    available: () => !store.offline,
    async insert(candle) {
      if (store.failWrites) throw new Error("write failed");
      records.push({ ...candle });
    },
    async loadActive(now) {
      if (store.failLoads) throw new Error("load failed");
      return records.filter((row) => row.expiresAt > now).map((row) => ({ ...row }));
    },
  };
  return store;
}
