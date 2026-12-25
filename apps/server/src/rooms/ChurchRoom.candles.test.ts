import { afterAll, beforeAll, beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { Server } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { ColyseusTestServer } from "@colyseus/testing";
import {
  CANDLES_PER_GUEST_MAX,
  CANDLE_LIFETIME_MS,
  CANDLE_RATE_LIMIT_BURST,
  CANDLE_SLOTS,
  CANDLE_SLOT_IDS,
  MESSAGE,
  ROOM_NAME,
  type CandleResult,
  type Unlock,
} from "@church/shared";
import { config } from "../config";
import { createCandleService, type CandleService } from "../services/candleService";
import { createMemoryCandleStore, type MemoryCandleStore } from "../services/candleStore";
import { issueGuestToken } from "../services/guestToken";
import { createTextFilter } from "../services/moderation/textFilter";
import { createMemoryProfileStore } from "../services/profileStore";
import { createMemoryProgressStore } from "../services/progressStore";
import { createUnlockService } from "../services/unlockService";
import { deriveUserKey } from "../services/userKey";
import { ChurchRoom } from "./ChurchRoom";

// Own port: the other room tests use 2570 to 2576 and 2580.
const TEST_PORT = 2577;
const T0 = Date.UTC(2026, 11, 18, 12, 0, 0);

const SLOT = (n: number) => CANDLE_SLOT_IDS[n]!;

function guest(name: string) {
  const { token, guestId } = issueGuestToken(config.GUEST_TOKEN_SECRET);
  return { options: { token, name }, guestId };
}

type Guest = ReturnType<typeof guest>;

describe("ChurchRoom candles", () => {
  let colyseus: ColyseusTestServer;
  let store: MemoryCandleStore;
  let time: number;

  beforeAll(async () => {
    const server = new Server({ transport: new WebSocketTransport() });
    server.define(ROOM_NAME, ChurchRoom);
    await server.listen(TEST_PORT);
    colyseus = new ColyseusTestServer(server);
  });

  afterAll(async () => {
    await colyseus.shutdown();
  });

  beforeEach(() => {
    store = createMemoryCandleStore();
    time = T0;
    vi.spyOn(console, "info").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const makeService = (): CandleService =>
    createCandleService({
      ensureUser: async () => {},
      store,
      filterText: createTextFilter({ words: ["blorp"], substrings: [] }),
      deriveKey: (guestId) => deriveUserKey(guestId, config.GUEST_TOKEN_SECRET),
      now: () => time,
    });

  async function newRoom(service: CandleService) {
    const room = await colyseus.createRoom<ChurchRoom>(ROOM_NAME);
    await room.attachCandles(service);
    return room;
  }

  /** Puts a player where their moves would have been accepted (the stand is far from the spawn). */
  function place(room: ChurchRoom, client: { sessionId: string }, x: number, z: number) {
    const player = room.state.players.get(client.sessionId)!;
    player.x = x;
    player.z = z;
    const accepted = (room as unknown as { accepted: Map<string, object> }).accepted;
    accepted.set(client.sessionId, { x, y: 0, z, rotY: 0, at: Date.now() - 1000 });
  }

  /** Everything a client is sent that is not state: every message, whatever its name. */
  interface Traffic {
    results: CandleResult[];
    raw: string[];
  }

  async function join(room: ChurchRoom, who: Guest, near = true) {
    const client = await colyseus.connectTo(room, who.options);
    const traffic: Traffic = { results: [], raw: [] };
    client.onMessage("*", (type: string | number, message: unknown) => {
      traffic.raw.push(JSON.stringify({ type, message }));
      if (type === MESSAGE.candleResult) traffic.results.push(message as CandleResult);
    });
    if (near) {
      const stand = CANDLE_SLOTS[0]!;
      place(room, client, stand.x, stand.z + 0.8);
    }
    return { client, traffic, who };
  }

  type Joined = Awaited<ReturnType<typeof join>>;

  async function light(who: Joined, payload: unknown): Promise<CandleResult> {
    const before = who.traffic.results.length;
    who.client.send(MESSAGE.lightCandle, payload);
    await vi.waitFor(() => expect(who.traffic.results.length).toBe(before + 1));
    return who.traffic.results[before]!;
  }

  it("lights a candle that a second client in the same hall sees, with the owner's name and key", async () => {
    const room = await newRoom(makeService());
    const ann = guest("Ann");
    const a = await join(room, ann);
    const b = await join(room, guest("Bob"), false);

    expect(await light(a, { slotId: SLOT(0), intention: "For Mum", isPublic: true })).toEqual({
      ok: true,
    });
    await vi.waitFor(() => expect(b.client.state.candles.size).toBe(1));
    const candle = b.client.state.candles.get(SLOT(0))!;
    expect(candle.ownerName).toBe("Ann");
    expect(candle.ownerKey).toBe(deriveUserKey(ann.guestId, config.GUEST_TOKEN_SECRET));
    expect(candle.intention).toBe("For Mum");
    expect(candle.expiresAt).toBe(T0 + CANDLE_LIFETIME_MS);
    expect(candle.slotId).toBe(SLOT(0));
  });

  it("keeps a private intention out of the state and out of every message", async () => {
    const service = makeService();
    const room = await newRoom(service);
    const a = await join(room, guest("Ann"));
    const b = await join(room, guest("Bob"), false);
    const secret = "SECRETWISH-for-my-brother";

    expect((await light(a, { slotId: SLOT(0), intention: secret })).ok).toBe(true);
    await vi.waitFor(() => expect(b.client.state.candles.size).toBe(1));
    // Let a few more patches go out before looking.
    await new Promise((resolve) => setTimeout(resolve, 150));

    for (const watcher of [a, b]) {
      expect(JSON.stringify(watcher.client.state.toJSON())).not.toContain(secret);
      expect(watcher.traffic.raw.join("\n")).not.toContain(secret);
    }
    expect(JSON.stringify(room.state.toJSON())).not.toContain(secret);
    expect(b.client.state.candles.get(SLOT(0))!.intention).toBe("");
    // It is kept, for the database.
    expect(store.records[0]!.intention).toBe(secret);
  });

  it("treats a public flag with no text as private, and shows a public intention in the state", async () => {
    const room = await newRoom(makeService());
    const a = await join(room, guest("Ann"));
    expect((await light(a, { slotId: SLOT(0), isPublic: true })).ok).toBe(true);
    expect(room.state.candles.get(SLOT(0))!.intention).toBe("");
    expect(store.records[0]).toMatchObject({ intention: null, isPublic: false });
  });

  it("masks a flagged word before it is stored or sent", async () => {
    const room = await newRoom(makeService());
    const a = await join(room, guest("Ann"));
    const b = await join(room, guest("Bob"), false);
    await light(a, { slotId: SLOT(0), intention: "you blorp", isPublic: true });
    await vi.waitFor(() => expect(b.client.state.candles.size).toBe(1));
    expect(b.client.state.candles.get(SLOT(0))!.intention).toBe("you *****");
    expect(JSON.stringify(store.records)).not.toContain("blorp");
    expect(b.traffic.raw.join("\n")).not.toContain("blorp");
  });

  it("answers slot_taken for a taken slot", async () => {
    const room = await newRoom(makeService());
    const a = await join(room, guest("Ann"));
    const b = await join(room, guest("Bob"));
    expect((await light(a, { slotId: SLOT(0) })).ok).toBe(true);
    expect(await light(b, { slotId: SLOT(0) })).toEqual({ ok: false, reason: "slot_taken" });
    expect(store.records).toHaveLength(1);
  });

  it("answers limit_reached for the fourth candle, also from a second session of the same guest", async () => {
    const room = await newRoom(makeService());
    const ann = guest("Ann");
    const a = await join(room, ann);
    // Each light uses a token: wait so the rate limiter does not answer first.
    const limiter = (room as unknown as { candleLimiter: { forget(k: string): void } })
      .candleLimiter;
    for (let i = 0; i < CANDLES_PER_GUEST_MAX - 1; i++) {
      expect((await light(a, { slotId: SLOT(i) })).ok).toBe(true);
    }
    const second = await join(room, ann);
    expect((await light(second, { slotId: SLOT(2) })).ok).toBe(true);
    limiter.forget(a.client.sessionId);
    expect(await light(a, { slotId: SLOT(3) })).toEqual({ ok: false, reason: "limit_reached" });
    limiter.forget(second.client.sessionId);
    expect(await light(second, { slotId: SLOT(4) })).toEqual({
      ok: false,
      reason: "limit_reached",
    });
  });

  it("answers too_far to a player far from the slot, and unknown_slot for an unknown id", async () => {
    const room = await newRoom(makeService());
    const a = await join(room, guest("Ann"), false); // at the spawn point, far from the chapel
    expect(await light(a, { slotId: SLOT(0) })).toEqual({ ok: false, reason: "too_far" });
    expect(await light(a, { slotId: "slot:nowhere" })).toEqual({
      ok: false,
      reason: "unknown_slot",
    });
    // The burst is two messages: give this client a fresh allowance.
    (room as unknown as { candleLimiter: { forget(k: string): void } }).candleLimiter.forget(
      a.client.sessionId,
    );
    expect(await light(a, { slotId: "pew:nave-L1" })).toEqual({
      ok: false,
      reason: "unknown_slot",
    });
    expect(store.records).toHaveLength(0);
  });

  it("ignores a malformed payload", async () => {
    const room = await newRoom(makeService());
    const a = await join(room, guest("Ann"));
    a.client.send(MESSAGE.lightCandle, { slotId: SLOT(0), isPublic: "yes" });
    a.client.send(MESSAGE.lightCandle, { slotId: SLOT(0), extra: 1 });
    a.client.send(MESSAGE.lightCandle, "hello");
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(a.traffic.results).toEqual([]);
    expect(store.records).toHaveLength(0);
  });

  it("rate limits a flood", async () => {
    const room = await newRoom(makeService());
    const a = await join(room, guest("Ann"));
    const sends = CANDLE_RATE_LIMIT_BURST + 4;
    for (let i = 0; i < sends; i++) a.client.send(MESSAGE.lightCandle, { slotId: SLOT(i) });
    await vi.waitFor(() => expect(a.traffic.results.length).toBe(sends));
    const limited = a.traffic.results.filter((r) => r.reason === "rate_limited");
    expect(limited.length).toBeGreaterThanOrEqual(sends - CANDLE_RATE_LIMIT_BURST - 1);
    expect(store.records.length).toBeLessThanOrEqual(CANDLE_RATE_LIMIT_BURST);
  });

  it("answers unavailable when there is no database", async () => {
    store.offline = true;
    const room = await newRoom(makeService());
    const a = await join(room, guest("Ann"));
    expect(await light(a, { slotId: SLOT(0) })).toEqual({ ok: false, reason: "unavailable" });
    expect(room.state.candles.size).toBe(0);
  });

  it("shows a candle lit in another hall, at once and in every hall", async () => {
    const service = makeService();
    const room1 = await newRoom(service);
    const room2 = await newRoom(service);
    expect(room2.roomId).not.toBe(room1.roomId);
    const a = await join(room1, guest("Ann"));
    const b = await join(room2, guest("Bob"), false);
    await light(a, { slotId: SLOT(3), intention: "hi", isPublic: true });
    await vi.waitFor(() => expect(b.client.state.candles.get(SLOT(3))?.intention).toBe("hi"));
    expect(room2.state.candles.size).toBe(1);
  });

  it("puts out an expired candle in every room on the next tick", async () => {
    const service = makeService();
    const room1 = await newRoom(service);
    const room2 = await newRoom(service);
    room1.candleExpiryCheckSeconds = 0.05;
    room2.candleExpiryCheckSeconds = 0.05;
    await room1.attachCandles(service);
    await room2.attachCandles(service);
    const a = await join(room1, guest("Ann"));
    const b = await join(room2, guest("Bob"), false);
    await light(a, { slotId: SLOT(0) });
    await vi.waitFor(() => expect(b.client.state.candles.size).toBe(1));

    time = T0 + CANDLE_LIFETIME_MS - 1000;
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(room1.state.candles.size).toBe(1);
    expect(room2.state.candles.size).toBe(1);

    time = T0 + CANDLE_LIFETIME_MS;
    await vi.waitFor(() => expect(room1.state.candles.size).toBe(0));
    await vi.waitFor(() => expect(room2.state.candles.size).toBe(0));
    await vi.waitFor(() => expect(b.client.state.candles.size).toBe(0));
    // The slot can be lit again.
    expect((await light(a, { slotId: SLOT(0) })).ok).toBe(true);
    await vi.waitFor(() => expect(b.client.state.candles.size).toBe(1));
  });

  it("starts a room created after a restart with the saved candles", async () => {
    const first = makeService();
    const room1 = await newRoom(first);
    const a = await join(room1, guest("Ann"));
    await light(a, { slotId: SLOT(0), intention: "kept", isPublic: true });
    await light(a, { slotId: SLOT(1), intention: "private one" });

    // "Restart": a new service on the same store, a new room.
    const restarted = makeService();
    const room2 = await newRoom(restarted);
    expect([...room2.state.candles.keys()].sort()).toEqual([SLOT(0), SLOT(1)]);
    const b = await join(room2, guest("Bob"), false);
    expect(b.client.state.candles.get(SLOT(0))!.intention).toBe("kept");
    expect(b.client.state.candles.get(SLOT(1))!.intention).toBe("");
    expect(JSON.stringify(b.client.state.toJSON())).not.toContain("private one");
  });

  it("opens with no candles when the database is down, and shows them once it is back", async () => {
    const seed = makeService();
    const room0 = await newRoom(seed);
    const a = await join(room0, guest("Ann"));
    await light(a, { slotId: SLOT(0) });

    store.failLoads = true;
    const restarted = makeService();
    const room = await newRoom(restarted);
    room.candleExpiryCheckSeconds = 0.05;
    await room.attachCandles(restarted);
    expect(room.state.candles.size).toBe(0);

    store.failLoads = false;
    time += 31_000; // past the retry interval
    await vi.waitFor(() => expect(room.state.candles.size).toBe(1));
  });

  // A test list: the shipped one is empty, and the only style is the classic one.
  const LOCKED_CLASSIC: readonly Unlock[] = [
    { itemId: "classic", kind: "candleStyle", badgeId: "candles-10" },
  ];

  async function lockedRoom() {
    const room = await newRoom(makeService());
    const progress = createMemoryProgressStore();
    room.unlocks = createUnlockService({
      progress,
      profiles: createMemoryProfileStore(),
      unlocks: LOCKED_CLASSIC,
    });
    return { room, progress };
  }

  it("refuses a locked style, also from an older client that sends none", async () => {
    const { room } = await lockedRoom();
    const a = await join(room, guest("Ann"));
    expect(await light(a, { slotId: SLOT(0), styleId: "classic" })).toEqual({
      ok: false,
      reason: "locked",
    });
    expect(await light(a, { slotId: SLOT(0) })).toEqual({ ok: false, reason: "locked" });
    expect(store.records).toHaveLength(0);
  });

  it("lights a locked style once its badge is earned", async () => {
    const { room, progress } = await lockedRoom();
    const ann = guest("Ann");
    const a = await join(room, ann);
    await progress.addBadges(ann.guestId, ["candles-10"], T0);
    expect(await light(a, { slotId: SLOT(0), styleId: "classic" })).toEqual({ ok: true });
    expect(store.records).toHaveLength(1);
  });

  it("counts a locked style as locked when the database is down", async () => {
    const { room, progress } = await lockedRoom();
    const ann = guest("Ann");
    const a = await join(room, ann);
    await progress.addBadges(ann.guestId, ["candles-10"], T0);
    progress.failAll = true;
    expect(await light(a, { slotId: SLOT(0) })).toEqual({ ok: false, reason: "locked" });
  });

  it("puts the style in the state and the store, classic when none is sent", async () => {
    const room = await newRoom(makeService());
    const a = await join(room, guest("Ann"));
    const b = await join(room, guest("Bob"), false);
    expect((await light(a, { slotId: SLOT(0) })).ok).toBe(true);
    await vi.waitFor(() => expect(b.client.state.candles.size).toBe(1));
    expect(b.client.state.candles.get(SLOT(0))!.styleId).toBe("classic");
    expect(store.records[0]!.styleId).toBe("classic");
  });

  it("leaves no timer and no subscription behind when the room is disposed", async () => {
    const service = makeService();
    const room = await newRoom(service);
    expect(room.candlesAttached).toBe(true);
    const listener = vi.fn();
    service.subscribe(listener);
    await room.disconnect();
    await vi.waitFor(() => expect(room.candlesAttached).toBe(false));
    // A candle lit afterwards does not touch the disposed room.
    const other = await newRoom(service);
    const a = await join(other, guest("Ann"));
    await light(a, { slotId: SLOT(0) });
    expect(room.state.candles.size).toBe(0);
  });
});
