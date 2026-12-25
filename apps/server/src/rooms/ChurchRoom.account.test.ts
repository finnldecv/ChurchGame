import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { Server } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { ColyseusTestServer } from "@colyseus/testing";
import { ROOM_NAME } from "@church/shared";
import { config } from "../config";
import { issueGuestToken } from "../services/guestToken";
import { createIdentityService, type VerifyAccountToken } from "../services/identity";
import { createTextFilter } from "../services/moderation/textFilter";
import { deriveUserKey } from "../services/userKey";
import { createUserService } from "../services/userService";
import { createMemoryUserStore } from "../services/userStore";
import { ChurchRoom } from "./ChurchRoom";

// Own port: the other room tests use 2570 to 2577 and 2580.
const TEST_PORT = 2581;
const SESSION = "head.body.sig";
const verifyAccountToken: VerifyAccountToken = async (token) =>
  token === SESSION ? "user_a" : null;

describe("ChurchRoom accounts", () => {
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
    const store = createMemoryUserStore();
    const users = createUserService({ store });
    const room = await colyseus.createRoom<ChurchRoom>(ROOM_NAME);
    // A refused join must not dispose the empty room between two attempts.
    room.autoDispose = false;
    room.users = users;
    room.identity = createIdentityService({
      secret: config.GUEST_TOKEN_SECRET,
      users,
      verifyAccountToken,
    });
    room.filterText = createTextFilter({ words: ["blorp"], substrings: [] });
    const join = (options: object) => colyseus.connectTo(room, { name: "Ann", ...options });
    return { room, store, users, join };
  }

  const guest = () => issueGuestToken(config.GUEST_TOKEN_SECRET);

  it("makes the guest's row on join", async () => {
    const { store, join } = await setup();
    const { token, guestId } = guest();
    await join({ token });
    await vi.waitFor(() => expect(store.records.map((r) => r.id)).toEqual([guestId]));
  });

  it("lets an account in as the same person it was as a guest", async () => {
    const { room, users, join } = await setup();
    const { token, guestId } = guest();
    const before = await join({ token });
    const key = room.state.players.get(before.sessionId)!.userKey;
    await users.link({ authId: "user_a", guestId });

    const after = await join({ token: SESSION });
    expect(room.state.players.get(after.sessionId)!.userKey).toBe(key);
    expect(key).toBe(deriveUserKey(guestId, config.GUEST_TOKEN_SECRET));
    await expect(join({ token })).rejects.toThrow("invalid_token");
  });

  it("refuses a banned guest and a banned account", async () => {
    const { store, users, join } = await setup();
    const { token, guestId } = guest();
    await users.ensureUser(guestId);
    store.ban(guestId, Date.now() + 60_000);
    await expect(join({ token })).rejects.toThrow("banned");

    const made = await users.link({ authId: "user_a" });
    if (!made.ok) throw new Error("expected a row");
    store.ban(made.userId, Date.now() + 60_000);
    await expect(join({ token: SESSION })).rejects.toThrow("banned");
  });

  it("refuses an account, but not a guest, when the database is down", async () => {
    const { store, join } = await setup();
    store.failAll = true;
    await expect(join({ token: SESSION })).rejects.toThrow("account_unavailable");
    await expect(join({ token: guest().token })).resolves.toBeTruthy();
  });

  it("keeps the name and avatar codes for an account with a valid session", async () => {
    const { users, join } = await setup();
    await users.link({ authId: "user_a" });
    await expect(join({ token: SESSION, name: "blorp" })).rejects.toThrow("name_not_allowed");
    const avatar = { bodyPreset: "robot", outfitColor: "gold" };
    await expect(join({ token: SESSION, avatar })).rejects.toThrow("invalid_avatar");
    await expect(join({ token: "bad.session.token", avatar })).rejects.toThrow("invalid_token");
  });
});
