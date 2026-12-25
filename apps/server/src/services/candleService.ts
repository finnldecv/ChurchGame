import { randomUUID } from "node:crypto";
import {
  CANDLES_PER_GUEST_MAX,
  CANDLE_INTENTION_MAX_LENGTH,
  CANDLE_LIFETIME_MS,
  CANDLE_LOAD_RETRY_MS,
  CANDLE_SLOT_IDS,
  collapseWhitespace,
  isCandleSlotId,
  type CandleFailure,
} from "@church/shared";
import type { CandleStore, StoredCandle } from "./candleStore";
import type { FilterText } from "./moderation/textFilter";

/** A candle that is burning, as rooms mirror it. No guest id, and no private text, ever. */
export interface ActiveCandle {
  id: string;
  slotId: string;
  ownerName: string;
  /** The owner's public pseudonym (userKey), so a client can hide a muted owner's text. */
  ownerKey: string;
  /** The public intention (already filtered), or "" when the candle is private or has none. */
  publicIntention: string;
  styleId: string;
  /** Ms since the epoch, UTC. */
  expiresAt: number;
}

export interface LightRequest {
  guestId: string;
  ownerName: string;
  slotId: string;
  /** Cleaned text from the schema; filtered and cut here before anything stores it. */
  intention: string;
  isPublic: boolean;
  /** Already checked against the player's unlocks by the room. */
  styleId: string;
}

/** The service only refuses with these. `too_far` and `rate_limited` belong to the room. */
export type LightFailure = Extract<
  CandleFailure,
  "slot_taken" | "limit_reached" | "unknown_slot" | "unavailable"
>;

export type LightOutcome = { ok: true; candle: ActiveCandle } | { ok: false; reason: LightFailure };

export interface CandleService {
  /**
   * Loads the saved candles once. Never rejects. A failed load is not tried again for 30 s;
   * call it again (a room's tick does) to retry. Resolves when the load attempt is over.
   */
  ready(): Promise<void>;
  /** True once the saved candles have been loaded. */
  isLoaded(): boolean;
  light(request: LightRequest): Promise<LightOutcome>;
  /** The burning candles, in slot order. */
  active(): ActiveCandle[];
  /** Removes candles whose time is up (`expiresAt <= now`). Returns how many went out. */
  pruneExpired(now?: number): number;
  /** Called whenever the set of active candles changes. Returns the unsubscribe function. */
  subscribe(listener: () => void): () => void;
}

interface Options {
  store: CandleStore;
  /** The word filter. Applied before the store ever sees the text. */
  filterText: FilterText;
  /** guest id → public userKey. */
  deriveKey: (guestId: string) => string;
  /** Makes the guest's user row before a row refers to it (Spec 49). */
  ensureUser: (guestId: string) => Promise<void>;
  /** Clock in ms. Injected so tests control time. */
  now?: () => number;
}

interface Entry {
  slotId: string;
  ownerGuestId: string;
  /** Set once the row is written. A claim without it is still being written. */
  lit?: ActiveCandle;
}

const SLOT_ORDER: ReadonlyMap<string, number> = new Map(CANDLE_SLOT_IDS.map((id, i) => [id, i]));

/**
 * The app-wide candle registry (Spec 25). It lives in memory with the database as the record, so
 * it assumes one server process. It claims a slot in memory before writing, so two requests
 * cannot take one slot, and publishes to rooms only after the write succeeded. Logs hold slot
 * ids, counts and reasons, never intention text.
 */
export function createCandleService({
  store,
  filterText,
  deriveKey,
  ensureUser,
  now = Date.now,
}: Options): CandleService {
  const entries = new Map<string, Entry>();
  const listeners = new Set<() => void>();
  let loaded = false;
  let loading: Promise<void> | undefined;
  let lastFailureAt = Number.NEGATIVE_INFINITY;

  function notify() {
    for (const listener of [...listeners]) {
      try {
        listener();
      } catch (error) {
        console.error(`candle listener failed (${error instanceof Error ? error.name : "error"})`);
      }
    }
  }

  function activeList(): ActiveCandle[] {
    const list: ActiveCandle[] = [];
    for (const entry of entries.values()) if (entry.lit) list.push(entry.lit);
    return list.sort((a, b) => (SLOT_ORDER.get(a.slotId) ?? 0) - (SLOT_ORDER.get(b.slotId) ?? 0));
  }

  function toActive(row: StoredCandle): ActiveCandle {
    return {
      id: row.id,
      slotId: row.slotId,
      ownerName: row.ownerName,
      ownerKey: deriveKey(row.ownerGuestId),
      publicIntention: row.isPublic && row.intention ? row.intention : "",
      styleId: row.styleId,
      expiresAt: row.expiresAt,
    };
  }

  function prune(t: number): number {
    let removed = 0;
    for (const [slotId, entry] of entries) {
      if (entry.lit && entry.lit.expiresAt <= t) {
        entries.delete(slotId);
        removed += 1;
      }
    }
    return removed;
  }

  async function load(): Promise<void> {
    if (!store.available()) return; // nothing to load; try again later, quietly
    try {
      const t = now();
      const rows = await store.loadActive(t);
      for (const row of rows) {
        if (!isCandleSlotId(row.slotId) || row.expiresAt <= t) continue;
        const held = entries.get(row.slotId);
        // A candle lit while loading wins; otherwise the later expiry wins on a duplicate row.
        if (held && (held.lit === undefined || held.lit.expiresAt >= row.expiresAt)) continue;
        entries.set(row.slotId, {
          slotId: row.slotId,
          ownerGuestId: row.ownerGuestId,
          lit: toActive(row),
        });
      }
      loaded = true;
      console.info(`candles loaded (${rows.length} active)`);
      notify();
    } catch (error) {
      lastFailureAt = now();
      console.warn(
        `candles not loaded (${error instanceof Error ? error.name : "error"}): will retry`,
      );
    }
  }

  function ready(): Promise<void> {
    if (loaded) return Promise.resolve();
    if (loading) return loading;
    if (now() - lastFailureAt < CANDLE_LOAD_RETRY_MS) return Promise.resolve();
    loading = load().finally(() => {
      loading = undefined;
    });
    return loading;
  }

  return {
    ready,

    isLoaded: () => loaded,

    async light({ guestId, ownerName, slotId, intention, isPublic, styleId }) {
      if (!store.available()) return { ok: false, reason: "unavailable" };
      await ready();
      // Unknown saved candles would make "slot free" a guess, so refuse until they are loaded.
      if (!loaded) return { ok: false, reason: "unavailable" };

      // Everything from here to the claim is synchronous: no other request can slip in between.
      const t = now();
      if (prune(t) > 0) notify();
      if (!isCandleSlotId(slotId)) return { ok: false, reason: "unknown_slot" };
      if (entries.has(slotId)) return { ok: false, reason: "slot_taken" };
      let owned = 0;
      for (const entry of entries.values()) if (entry.ownerGuestId === guestId) owned += 1;
      if (owned >= CANDLES_PER_GUEST_MAX) return { ok: false, reason: "limit_reached" };

      const claim: Entry = { slotId, ownerGuestId: guestId };
      entries.set(slotId, claim);

      // Moderation before storage (invariant 2): the stored and sent text is the masked one.
      const text =
        intention === ""
          ? ""
          : collapseWhitespace(filterText(intention).text)
              .slice(0, CANDLE_INTENTION_MAX_LENGTH)
              .trim();
      const row: StoredCandle = {
        id: randomUUID(),
        ownerGuestId: guestId,
        ownerName,
        slotId,
        intention: text === "" ? null : text,
        isPublic: isPublic && text !== "",
        styleId,
        litAt: t,
        expiresAt: t + CANDLE_LIFETIME_MS,
      };
      try {
        await ensureUser(guestId);
        await store.insert(row);
      } catch (error) {
        if (entries.get(slotId) === claim) entries.delete(slotId);
        console.error(
          `candle not stored (${error instanceof Error ? error.name : "error"}) ${slotId}`,
        );
        return { ok: false, reason: "unavailable" };
      }
      const candle = toActive(row);
      claim.lit = candle;
      console.info(`candle lit ${slotId} (${row.isPublic ? "public" : "private"})`);
      notify();
      return { ok: true, candle };
    },

    active: activeList,

    pruneExpired(t = now()) {
      const removed = prune(t);
      if (removed > 0) {
        console.info(`candles expired (${removed})`);
        notify();
      }
      return removed;
    },

    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
