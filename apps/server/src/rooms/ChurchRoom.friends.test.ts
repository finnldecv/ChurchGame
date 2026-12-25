import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { Server } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { ColyseusTestServer } from "@colyseus/testing";
import { MESSAGE, ROOM_NAME, type FriendRequestResult } from "@church/shared";
import { config } from "../config";
import { createFriendService } from "../services/friendService";
import { createMemoryFriendStore } from "../services/friendStore";
import { issueGuestToken } from "../services/guestToken";
import { createIdentityService, type VerifyAccountToken } from "../services/identity";
import { createTextFilter } from "../services/moderation/textFilter";
import { createPresenceService } from "../services/presenceService";
import { deriveUserKey } from "../services/userKey";
import { createUserService } from "../services/userService";
import { createMemoryUserStore } from "../services/userStore";
import { ChurchRoom } from "./ChurchRoom";

// Own port: the other room tests use 2570 to 2583.
const TEST_PORT = 2584;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const verifyAccountToken: VerifyAccountToken = async (token) =>
  /^session\.(\w+)\.sig$/.exec(token)?.[1] ?? null;

describe("ChurchRoom friends", () => {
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

  /** A room with two accounts (Ann, Bob) and a guest, all joined, friends kept in memory. */
  async function setup() {
    const users = createUserService({ store: createMemoryUserStore() });
    const store = createMemoryFriendStore();
    const presence = createPresenceService();
    const friends = createFriendService({ store, presence, secret: config.GUEST_TOKEN_SECRET });
    const identity = createIdentityService({
      secret: config.GUEST_TOKEN_SECRET,
      users,
      verifyAccountToken,
    });
    const makeRoom = async () => {
      const room = await colyseus.createRoom<ChurchRoom>(ROOM_NAME);
      room.users = users;
      room.identity = identity;
      room.friendService = friends;
      room.friendPresence = presence;
      room.filterText = createTextFilter({ words: [], substrings: [] });
      return room;
    };
    const room = await makeRoom();
    const account = async (authId: string) => {
      const made = await users.link({ authId });
      if (!made.ok) throw new Error("expected a row");
      return made.userId;
    };
    const ids = { ann: await account("ann"), bob: await account("bob") };
    const join = async (token: string, name: string, into = room) => {
      const client = await colyseus.connectTo(into, { token, name });
      const results: FriendRequestResult[] = [];
      client.onMessage(MESSAGE.friendRequestResult, (m: FriendRequestResult) => results.push(m));
      client.onMessage(MESSAGE.hiddenPlayers, () => {});
      client.send(MESSAGE.blockList, { entries: [] });
      const ask = async (targetId: string) => {
        const before = results.length;
        client.send(MESSAGE.friendRequest, { targetId });
        await vi.waitFor(() => expect(results.length).toBe(before + 1));
        return results[before]!;
      };
      return { client, results, ask };
    };
    const ann = await join("session.ann.sig", "Ann");
    const bob = await join("session.bob.sig", "Bob");
    const guest = await join(issueGuestToken(config.GUEST_TOKEN_SECRET).token, "Gil");
    return { room, makeRoom, join, ann, bob, guest, ids, store, presence, friends };
  }

  it("stores a request between account ids the server resolved", async () => {
    const { ann, bob, ids, store } = await setup();
    expect(await ann.ask(bob.client.sessionId)).toEqual({ ok: true });
    expect(store.records).toHaveLength(1);
    expect(store.records[0]!.requestedById).toBe(ids.ann);
    expect([store.records[0]!.userLowId, store.records[0]!.userHighId]).toContain(ids.bob);
  });

  it("refuses a guest, a guest target, yourself and an unknown id", async () => {
    const { ann, bob, guest, store } = await setup();
    expect(await guest.ask(bob.client.sessionId)).toEqual({ ok: false, reason: "not_member" });
    expect(await ann.ask(guest.client.sessionId)).toEqual({
      ok: false,
      reason: "target_not_member",
    });
    expect(await ann.ask(ann.client.sessionId)).toEqual({ ok: false, reason: "self" });
    expect(await ann.ask("nobody")).toEqual({ ok: false, reason: "not_found" });
    expect(store.records).toHaveLength(0);
  });

  it("answers a blocked request like any other, and stores nothing", async () => {
    const { ann, bob, ids, store } = await setup();
    bob.client.send(MESSAGE.blockList, {
      entries: [{ key: deriveUserKey(ids.ann, config.GUEST_TOKEN_SECRET), mode: "block" }],
    });
    await sleep(100);
    expect(await ann.ask(bob.client.sessionId)).toEqual({ ok: true });
    expect(store.records).toHaveLength(0);
  });

  it("limits a flood, and drops an invalid payload without a reply", async () => {
    const { ann, bob, store } = await setup();
    for (const payload of [{}, { targetId: 7 }, { targetId: "a", userId: "b" }, "x", null]) {
      ann.client.send(MESSAGE.friendRequest, payload);
    }
    await sleep(150);
    expect(ann.results).toEqual([]);
    for (let i = 0; i < 3; i++) await ann.ask(bob.client.sessionId);
    expect(await ann.ask(bob.client.sessionId)).toEqual({ ok: false, reason: "rate_limited" });
    expect(store.records).toHaveLength(1);
  });

  it("knows which hall an account is in, only while it is there", async () => {
    const { makeRoom, join, ann, bob, guest, ids, presence } = await setup();
    await vi.waitFor(() => expect(presence.hallOf(ids.ann, ids.bob)).not.toBeNull());
    // The guest is not tracked: two accounts only.
    expect(presence.size()).toBe(2);

    const other = await makeRoom();
    const moved = await join("session.bob.sig", "Bob", other);
    await vi.waitFor(() => expect(presence.hallOf(ids.ann, ids.bob)?.roomId).toBe(other.roomId));
    await bob.client.leave();
    await moved.client.leave();
    await vi.waitFor(() => expect(presence.hallOf(ids.ann, ids.bob)).toBeNull());
    await ann.client.leave();
    await guest.client.leave();
    await vi.waitFor(() => expect(presence.size()).toBe(0));
  });
});
