import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { Server } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { ColyseusTestServer } from "@colyseus/testing";
import { CANDLE_SLOTS, MESSAGE, ROOM_NAME, type CandleResult } from "@church/shared";
import { config } from "../config";
import { createBadgeService } from "../services/badgeService";
import { createCandleService } from "../services/candleService";
import { createMemoryCandleStore } from "../services/candleStore";
import { issueGuestToken } from "../services/guestToken";
import { createIdentityService } from "../services/identity";
import { createTextFilter } from "../services/moderation/textFilter";
import { createMemoryProgressStore } from "../services/progressStore";
import { deriveUserKey } from "../services/userKey";
import { createUserService } from "../services/userService";
import { createMemoryUserStore } from "../services/userStore";
import { ChurchRoom } from "./ChurchRoom";

// Own port: the other room tests use 2570 to 2582.
const TEST_PORT = 2583;

describe("ChurchRoom visits and badges", () => {
  let colyseus: ColyseusTestServer;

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
    vi.spyOn(console, "info").mockImplementation(() => {});
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  async function setup() {
    const store = createMemoryProgressStore();
    const users = createUserService({ store: createMemoryUserStore() });
    const room = await colyseus.createRoom<ChurchRoom>(ROOM_NAME);
    room.autoDispose = false;
    room.users = users;
    room.identity = createIdentityService({ secret: config.GUEST_TOKEN_SECRET, users });
    room.profiles = { save: async () => {} };
    room.progress = createBadgeService({ store });
    await room.attachCandles(
      createCandleService({
        ensureUser: async () => {},
        store: createMemoryCandleStore(),
        filterText: createTextFilter({ words: [], substrings: [] }),
        deriveKey: (guestId) => deriveUserKey(guestId, config.GUEST_TOKEN_SECRET),
      }),
    );
    const { token, guestId } = issueGuestToken(config.GUEST_TOKEN_SECRET);
    const join = () => colyseus.connectTo(room, { token, name: "Ann" });
    return { room, store, guestId, join };
  }

  /** Joins, walks up to the candle stand (as accepted moves would) and lights a candle. */
  async function joinAndLight({ room, join }: Awaited<ReturnType<typeof setup>>) {
    const client = await join();
    const stand = CANDLE_SLOTS[0]!;
    const accepted = (room as unknown as { accepted: Map<string, object> }).accepted;
    accepted.set(client.sessionId, {
      x: stand.x,
      y: 0,
      z: stand.z + 0.8,
      rotY: 0,
      at: Date.now() - 1000,
    });
    let result: CandleResult | undefined;
    client.onMessage(MESSAGE.candleResult, (message: CandleResult) => (result = message));
    client.send(MESSAGE.lightCandle, { slotId: stand.id, intention: "", isPublic: false });
    await vi.waitFor(() => expect(result).toBeDefined());
    return result!;
  }

  it("records one visit for two joins on one day", async () => {
    const { store, guestId, join } = await setup();
    await (await join()).leave();
    await join();
    await vi.waitFor(async () => expect(await store.visitDays(guestId)).toHaveLength(1));
  });

  it("records nothing on a refused join", async () => {
    const { room, store, guestId } = await setup();
    const { token } = issueGuestToken(config.GUEST_TOKEN_SECRET);
    await expect(colyseus.connectTo(room, { token, name: "" })).rejects.toThrow();
    expect(await store.visitDays(guestId)).toEqual([]);
  });

  it("evaluates badges after a candle is lit", async () => {
    const context = await setup();
    const { store, guestId } = context;
    // The count rises only after the join was evaluated, so only the candle can award it.
    const evaluate = vi.spyOn(context.room.progress, "evaluate");
    const count = vi.spyOn(store, "candleCount").mockResolvedValueOnce(9).mockResolvedValue(10);
    expect(await joinAndLight(context)).toEqual({ ok: true });
    await vi.waitFor(async () =>
      expect((await store.badges(guestId)).map((badge) => badge.id)).toEqual(["candles-10"]),
    );
    expect(evaluate).toHaveBeenCalledWith(guestId);
    expect(count).toHaveBeenCalledTimes(2);
  });

  it("still lets the player join and light when the badge write fails", async () => {
    const context = await setup();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    context.store.failAll = true;
    expect(await joinAndLight(context)).toEqual({ ok: true });
    await vi.waitFor(() => expect(warn).toHaveBeenCalledTimes(2));
  });
});
