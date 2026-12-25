import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  CANDLES_PER_GUEST_MAX,
  CANDLE_INTENTION_MAX_LENGTH,
  CANDLE_LIFETIME_MS,
  CANDLE_LOAD_RETRY_MS,
  CANDLE_SLOT_IDS,
} from "@church/shared";
import { createCandleService, type CandleService, type LightRequest } from "./candleService";
import { createMemoryCandleStore, type MemoryCandleStore } from "./candleStore";
import { createTextFilter } from "./moderation/textFilter";

const T0 = Date.UTC(2026, 11, 18, 12, 0, 0);
const filterText = createTextFilter({ words: ["blorp"], substrings: [] });
const deriveKey = (guestId: string) => `key-of-${guestId}`;

function request(overrides: Partial<LightRequest> = {}): LightRequest {
  return {
    guestId: "guest-a",
    ownerName: "Ann",
    slotId: CANDLE_SLOT_IDS[0]!,
    intention: "",
    isPublic: false,
    styleId: "classic",
    ...overrides,
  };
}

describe("candleService", () => {
  let store: MemoryCandleStore;
  let time: number;
  let service: CandleService;

  const build = (ensureUser: (guestId: string) => Promise<void> = async () => {}) =>
    createCandleService({ store, filterText, deriveKey, ensureUser, now: () => time });

  beforeEach(() => {
    store = createMemoryCandleStore();
    time = T0;
    service = build();
    vi.spyOn(console, "info").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("lights a free slot and stores it for 24 hours (UTC ms)", async () => {
    const outcome = await service.light(request({ intention: "For Mum", isPublic: true }));
    expect(outcome.ok).toBe(true);
    expect(service.active()).toHaveLength(1);
    const candle = service.active()[0]!;
    expect(candle).toMatchObject({
      slotId: CANDLE_SLOT_IDS[0],
      ownerName: "Ann",
      ownerKey: "key-of-guest-a",
      publicIntention: "For Mum",
      expiresAt: T0 + CANDLE_LIFETIME_MS,
    });
    expect(store.records).toHaveLength(1);
    expect(store.records[0]).toMatchObject({
      ownerGuestId: "guest-a",
      litAt: T0,
      expiresAt: T0 + CANDLE_LIFETIME_MS,
      isPublic: true,
      intention: "For Mum",
    });
  });

  it("keeps a private intention in the store but not in the active candle", async () => {
    await service.light(request({ intention: "my secret", isPublic: false }));
    expect(store.records[0]).toMatchObject({ intention: "my secret", isPublic: false });
    expect(JSON.stringify(service.active())).not.toContain("my secret");
    expect(service.active()[0]!.publicIntention).toBe("");
  });

  it("stores no text for a candle with no intention", async () => {
    await service.light(request({ intention: "", isPublic: true }));
    expect(store.records[0]).toMatchObject({ intention: null, isPublic: false });
  });

  it("applies the filter before the store sees the text, private or public", async () => {
    await service.light(
      request({ slotId: CANDLE_SLOT_IDS[0]!, intention: "a blorp b", isPublic: true }),
    );
    await service.light(request({ slotId: CANDLE_SLOT_IDS[1]!, intention: "a blorp b" }));
    for (const row of store.records) {
      expect(row.intention).toBe("a ***** b");
      expect(JSON.stringify(row)).not.toContain("blorp");
    }
    expect(service.active()[0]!.publicIntention).toBe("a ***** b");
  });

  it("cuts the intention to the maximum length after filtering", async () => {
    await service.light(
      request({ intention: "x".repeat(CANDLE_INTENTION_MAX_LENGTH + 50), isPublic: true }),
    );
    expect(store.records[0]!.intention).toHaveLength(CANDLE_INTENTION_MAX_LENGTH);
  });

  it("refuses a taken slot and an unknown one", async () => {
    await service.light(request());
    expect(await service.light(request({ guestId: "guest-b" }))).toEqual({
      ok: false,
      reason: "slot_taken",
    });
    expect(await service.light(request({ slotId: "slot:nowhere" }))).toEqual({
      ok: false,
      reason: "unknown_slot",
    });
    expect(store.records).toHaveLength(1);
  });

  it("limits one guest across several sessions, not other guests", async () => {
    for (let i = 0; i < CANDLES_PER_GUEST_MAX; i++) {
      expect((await service.light(request({ slotId: CANDLE_SLOT_IDS[i]! }))).ok).toBe(true);
    }
    expect(await service.light(request({ slotId: CANDLE_SLOT_IDS[5]! }))).toEqual({
      ok: false,
      reason: "limit_reached",
    });
    const other = await service.light(request({ guestId: "guest-b", slotId: CANDLE_SLOT_IDS[5]! }));
    expect(other.ok).toBe(true);
  });

  it("gives the guest a place back when a candle goes out", async () => {
    for (let i = 0; i < CANDLES_PER_GUEST_MAX; i++) {
      await service.light(request({ slotId: CANDLE_SLOT_IDS[i]! }));
    }
    time = T0 + CANDLE_LIFETIME_MS;
    expect((await service.light(request({ slotId: CANDLE_SLOT_IDS[0]! }))).ok).toBe(true);
  });

  it("lets only one of two simultaneous requests win a slot", async () => {
    const results = await Promise.all([
      service.light(request({ guestId: "guest-a" })),
      service.light(request({ guestId: "guest-b" })),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.find((r) => !r.ok)).toEqual({ ok: false, reason: "slot_taken" });
    expect(store.records).toHaveLength(1);
  });

  it("counts a claim still being written toward the per-guest limit", async () => {
    const results = await Promise.all(
      CANDLE_SLOT_IDS.slice(0, CANDLES_PER_GUEST_MAX + 2).map((slotId) =>
        service.light(request({ slotId })),
      ),
    );
    expect(results.filter((r) => r.ok)).toHaveLength(CANDLES_PER_GUEST_MAX);
  });

  it("releases the claim and answers unavailable when the write fails", async () => {
    store.failWrites = true;
    expect(await service.light(request())).toEqual({ ok: false, reason: "unavailable" });
    expect(service.active()).toHaveLength(0);
    store.failWrites = false;
    expect((await service.light(request())).ok).toBe(true);
  });

  it("does not tell rooms about a candle whose write failed", async () => {
    const listener = vi.fn();
    service.subscribe(listener);
    await service.ready();
    listener.mockClear();
    store.failWrites = true;
    await service.light(request());
    expect(listener).not.toHaveBeenCalled();
  });

  it("answers unavailable without a database", async () => {
    store.offline = true;
    expect(await service.light(request())).toEqual({ ok: false, reason: "unavailable" });
  });

  describe("expiry", () => {
    it("removes exactly the candles whose time is up", async () => {
      await service.light(request({ slotId: CANDLE_SLOT_IDS[0]! }));
      time = T0 + 1000;
      await service.light(request({ slotId: CANDLE_SLOT_IDS[1]! }));

      expect(service.pruneExpired(T0 + CANDLE_LIFETIME_MS - 1)).toBe(0);
      expect(service.active()).toHaveLength(2);
      // The boundary instant: the first candle is out, the second (lit 1 s later) is not.
      expect(service.pruneExpired(T0 + CANDLE_LIFETIME_MS)).toBe(1);
      expect(service.active().map((c) => c.slotId)).toEqual([CANDLE_SLOT_IDS[1]]);
      expect(service.pruneExpired(T0 + 1000 + CANDLE_LIFETIME_MS)).toBe(1);
      expect(service.active()).toEqual([]);
    });

    it("keeps a candle lit at 23 h 59 min 59 s", async () => {
      await service.light(request());
      time = T0 + CANDLE_LIFETIME_MS - 1000;
      expect(service.pruneExpired()).toBe(0);
      expect(service.active()).toHaveLength(1);
    });

    it("leaves the row in the store, and frees the slot", async () => {
      await service.light(request());
      time = T0 + CANDLE_LIFETIME_MS;
      service.pruneExpired();
      expect(store.records).toHaveLength(1);
      expect((await service.light(request({ guestId: "guest-b" }))).ok).toBe(true);
      expect(store.records).toHaveLength(2);
    });

    it("frees an expired slot even when nobody pruned it yet", async () => {
      await service.light(request());
      time = T0 + CANDLE_LIFETIME_MS + 5;
      expect((await service.light(request({ guestId: "guest-b" }))).ok).toBe(true);
      expect(service.active()).toHaveLength(1);
    });
  });

  it("lists active candles in slot order, the same every time", async () => {
    await service.light(request({ guestId: "g1", slotId: CANDLE_SLOT_IDS[4]! }));
    await service.light(request({ guestId: "g2", slotId: CANDLE_SLOT_IDS[1]! }));
    await service.light(request({ guestId: "g3", slotId: CANDLE_SLOT_IDS[9]! }));
    const first = service.active().map((c) => c.slotId);
    expect(first).toEqual([CANDLE_SLOT_IDS[1], CANDLE_SLOT_IDS[4], CANDLE_SLOT_IDS[9]]);
    expect(service.active().map((c) => c.slotId)).toEqual(first);
  });

  describe("subscribe", () => {
    it("tells a listener about a lit candle and an expiry, until it unsubscribes", async () => {
      await service.ready();
      const listener = vi.fn();
      const unsubscribe = service.subscribe(listener);
      await service.light(request());
      expect(listener).toHaveBeenCalledTimes(1);
      service.pruneExpired(T0 + CANDLE_LIFETIME_MS);
      expect(listener).toHaveBeenCalledTimes(2);
      service.pruneExpired(T0 + CANDLE_LIFETIME_MS); // nothing left: no call
      expect(listener).toHaveBeenCalledTimes(2);
      unsubscribe();
      await service.light(request());
      expect(listener).toHaveBeenCalledTimes(2);
    });

    it("survives a listener that throws", async () => {
      await service.ready();
      const good = vi.fn();
      service.subscribe(() => {
        throw new Error("boom");
      });
      service.subscribe(good);
      expect((await service.light(request())).ok).toBe(true);
      expect(good).toHaveBeenCalled();
    });
  });

  describe("loading and restart", () => {
    it("shows the same active candles after a restart (a second service on the same store)", async () => {
      await service.light(
        request({ slotId: CANDLE_SLOT_IDS[0]!, intention: "hello", isPublic: true }),
      );
      await service.light(
        request({ guestId: "guest-b", slotId: CANDLE_SLOT_IDS[1]!, intention: "secret" }),
      );
      const before = service.active();

      const restarted = build();
      expect(restarted.active()).toEqual([]);
      await restarted.ready();
      expect(restarted.isLoaded()).toBe(true);
      expect(restarted.active()).toEqual(before);
      // The private text did not come back as public.
      expect(JSON.stringify(restarted.active())).not.toContain("secret");
      // And the slot and the limits still hold.
      expect(await restarted.light(request({ guestId: "guest-c" }))).toEqual({
        ok: false,
        reason: "slot_taken",
      });
    });

    it("does not bring back an expired candle", async () => {
      await service.light(request());
      time = T0 + CANDLE_LIFETIME_MS;
      const restarted = build();
      await restarted.ready();
      expect(restarted.active()).toEqual([]);
    });

    it("tells subscribers when the saved candles arrive", async () => {
      await service.light(request());
      const restarted = build();
      const listener = vi.fn();
      restarted.subscribe(listener);
      await restarted.ready();
      expect(listener).toHaveBeenCalledTimes(1);
    });

    it("retries a failed load, but not sooner than the retry interval", async () => {
      await service.light(request());
      const restarted = build();
      store.failLoads = true;
      await restarted.ready();
      expect(restarted.isLoaded()).toBe(false);

      store.failLoads = false;
      await restarted.ready(); // too soon: no attempt
      expect(restarted.isLoaded()).toBe(false);

      time += CANDLE_LOAD_RETRY_MS;
      await restarted.ready();
      expect(restarted.isLoaded()).toBe(true);
      expect(restarted.active()).toHaveLength(1);
    });

    it("refuses to light while the saved candles are not loaded", async () => {
      const failing = build();
      store.failLoads = true;
      expect(await failing.light(request())).toEqual({ ok: false, reason: "unavailable" });
      expect(store.records).toHaveLength(0);
    });

    it("loads once, even when asked at the same time", async () => {
      const spy = vi.spyOn(store, "loadActive");
      const fresh = build();
      await Promise.all([fresh.ready(), fresh.ready(), fresh.ready()]);
      await fresh.ready();
      expect(spy).toHaveBeenCalledTimes(1);
    });

    it("without a database it stays unloaded and quiet, and loads once one exists", async () => {
      store.offline = true;
      const fresh = build();
      await fresh.ready();
      expect(fresh.isLoaded()).toBe(false);
      store.offline = false;
      await fresh.ready();
      expect(fresh.isLoaded()).toBe(true);
    });
  });
});

describe("candleService users", () => {
  it("makes the owner's user row before it writes the candle", async () => {
    const store = createMemoryCandleStore();
    const calls: string[] = [];
    const service = createCandleService({
      store,
      filterText,
      deriveKey,
      ensureUser: async (guestId) => {
        calls.push(`${guestId}:${store.records.length}`);
      },
    });
    vi.spyOn(console, "info").mockImplementation(() => {});
    await service.light(request());
    expect(calls).toEqual(["guest-a:0"]);
    expect(store.records).toHaveLength(1);
  });

  it("frees the slot and writes nothing when the row cannot be made", async () => {
    const store = createMemoryCandleStore();
    let down = true;
    const service = createCandleService({
      store,
      filterText,
      deriveKey,
      ensureUser: async () => {
        if (down) throw new Error("down");
      },
    });
    vi.spyOn(console, "info").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await service.light(request())).toEqual({ ok: false, reason: "unavailable" });
    expect(store.records).toHaveLength(0);
    down = false;
    expect((await service.light(request())).ok).toBe(true);
  });
});
