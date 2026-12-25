import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { Server } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { ColyseusTestServer } from "@colyseus/testing";
import { DEFAULT_AVATAR, ROOM_NAME, type Avatar } from "@church/shared";
import { config } from "../config";
import { issueGuestToken } from "../services/guestToken";
import { createIdentityService } from "../services/identity";
import { createTextFilter } from "../services/moderation/textFilter";
import { createProfileService } from "../services/profileService";
import { createMemoryProfileStore } from "../services/profileStore";
import { createUserService } from "../services/userService";
import { createMemoryUserStore } from "../services/userStore";
import { ChurchRoom } from "./ChurchRoom";

// Own port: the other room tests use 2570 to 2577, 2580 and 2581.
const TEST_PORT = 2582;
const avatar: Avatar = { bodyPreset: "woman", outfitColor: "plum", outfitStyle: "outfit-2" };

describe("ChurchRoom profile saving", () => {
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
    const store = createMemoryProfileStore();
    const users = createUserService({ store: createMemoryUserStore() });
    const room = await colyseus.createRoom<ChurchRoom>(ROOM_NAME);
    room.autoDispose = false;
    room.users = users;
    room.identity = createIdentityService({ secret: config.GUEST_TOKEN_SECRET, users });
    room.profiles = createProfileService({ store });
    room.filterText = createTextFilter({ words: ["blorp"], substrings: [] });
    const { token, guestId } = issueGuestToken(config.GUEST_TOKEN_SECRET);
    const join = (options: object) =>
      colyseus.connectTo(room, { token, name: "Ann", avatar, ...options });
    return { room, store, guestId, join };
  }

  it("saves what the others see after an accepted join", async () => {
    const { room, store, guestId, join } = await setup();
    const client = await join({ name: "  Ann  " });
    const player = room.state.players.get(client.sessionId)!;
    await vi.waitFor(async () =>
      expect(await store.find(guestId)).toEqual({
        displayName: player.name,
        avatar: {
          bodyPreset: player.bodyPreset,
          outfitColor: player.outfitColor,
          outfitStyle: player.outfitStyle,
        },
        unlockedItems: [],
      }),
    );
    expect(player.name).toBe("Ann");
  });

  it("saves the default look when a join sends none", async () => {
    const { store, guestId, join } = await setup();
    await join({ avatar: undefined });
    await vi.waitFor(async () =>
      expect((await store.find(guestId)).avatar).toEqual(DEFAULT_AVATAR),
    );
  });

  it("saves nothing on a refused join", async () => {
    const { store, guestId, join } = await setup();
    await expect(join({ name: "blorp" })).rejects.toThrow("name_not_allowed");
    await expect(join({ avatar: { bodyPreset: "robot", outfitColor: "gold" } })).rejects.toThrow(
      "invalid_avatar",
    );
    await expect(join({ token: "bad.token" })).rejects.toThrow("invalid_token");
    expect(await store.find(guestId)).toEqual({
      displayName: null,
      avatar: null,
      unlockedItems: [],
    });
  });

  it("still lets the player in when the store fails, and logs no name", async () => {
    const { room, store, join } = await setup();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    store.failAll = true;
    const client = await join({ name: "Zebedee" });
    expect(room.state.players.has(client.sessionId)).toBe(true);
    await vi.waitFor(() => expect(warn).toHaveBeenCalled());
    expect(JSON.stringify(warn.mock.calls)).not.toContain("Zebedee");
  });
});
