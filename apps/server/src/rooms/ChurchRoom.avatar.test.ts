import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Server } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { ColyseusTestServer } from "@colyseus/testing";
import {
  DEFAULT_AVATAR,
  INVALID_AVATAR_MESSAGE,
  INVALID_TOKEN_MESSAGE,
  MESSAGE,
  ROOM_NAME,
  type Unlock,
} from "@church/shared";
import { config } from "../config";
import { issueGuestToken } from "../services/guestToken";
import { createMemoryProfileStore } from "../services/profileStore";
import { createMemoryProgressStore } from "../services/progressStore";
import { createUnlockService } from "../services/unlockService";
import { ChurchRoom } from "./ChurchRoom";

// Own port: the other room tests use 2570 to 2575 (and the emote ones above).
const TEST_PORT = 2580;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function options(name: string, avatar?: unknown) {
  const base = { token: issueGuestToken(config.GUEST_TOKEN_SECRET).token, name };
  return avatar === undefined ? base : { ...base, avatar };
}

describe("ChurchRoom avatars", () => {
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

  // A test list: the shipped one is empty.
  const LOCKED_STYLE: readonly Unlock[] = [
    { itemId: "outfit-3", kind: "outfitStyle", badgeId: "streak-7" },
  ];
  const locked = { bodyPreset: "man", outfitColor: "gold", outfitStyle: "outfit-3" };

  async function lockedRoom() {
    const room = await colyseus.createRoom<ChurchRoom>(ROOM_NAME);
    room.autoDispose = false;
    const progress = createMemoryProgressStore();
    room.unlocks = createUnlockService({
      progress,
      profiles: createMemoryProfileStore(),
      unlocks: LOCKED_STYLE,
    });
    const { token, guestId } = issueGuestToken(config.GUEST_TOKEN_SECRET);
    const join = (avatar?: unknown) =>
      colyseus.connectTo(room, { token, name: "Ann", ...(avatar ? { avatar } : {}) });
    return { room, progress, guestId, join };
  }

  it("refuses a locked outfit style as an unusable avatar, with no Player", async () => {
    const { room, join } = await lockedRoom();
    await expect(join(locked)).rejects.toThrow(INVALID_AVATAR_MESSAGE);
    expect(room.state.players.size).toBe(0);
  });

  it("accepts it once the badge is earned", async () => {
    const { room, progress, guestId, join } = await lockedRoom();
    await progress.addBadges(guestId, ["streak-7"], 0);
    const client = await join(locked);
    expect(room.state.players.get(client.sessionId)!.outfitStyle).toBe("outfit-3");
  });

  it("with the database down refuses the locked style but not a free one", async () => {
    const { room, progress, guestId, join } = await lockedRoom();
    await progress.addBadges(guestId, ["streak-7"], 0);
    progress.offline = true;
    await expect(join(locked)).rejects.toThrow(INVALID_AVATAR_MESSAGE);
    await join();
    expect(room.state.players.size).toBe(1);
  });

  it("uses the default avatar when none is sent", async () => {
    const room = await colyseus.createRoom<ChurchRoom>(ROOM_NAME);
    const client = await colyseus.connectTo(room, options("Ann"));
    const player = room.state.players.get(client.sessionId)!;
    expect(player.bodyPreset).toBe(DEFAULT_AVATAR.bodyPreset);
    expect(player.outfitColor).toBe(DEFAULT_AVATAR.outfitColor);
    expect(player.outfitStyle).toBe(DEFAULT_AVATAR.outfitStyle);
  });

  it("gives an older client (no outfitStyle) the default style", async () => {
    const room = await colyseus.createRoom<ChurchRoom>(ROOM_NAME);
    const client = await colyseus.connectTo(
      room,
      options("Ann", { bodyPreset: "child", outfitColor: "plum" }),
    );
    const player = room.state.players.get(client.sessionId)!;
    expect(player.bodyPreset).toBe("child");
    expect(player.outfitStyle).toBe(DEFAULT_AVATAR.outfitStyle);
  });

  it("shows a valid outfit style to a second client", async () => {
    const room = await colyseus.createRoom<ChurchRoom>(ROOM_NAME);
    const a = await colyseus.connectTo(
      room,
      options("Ann", { bodyPreset: "man", outfitColor: "gold", outfitStyle: "outfit-3" }),
    );
    const b = await colyseus.connectTo(room, options("Bob"));
    await room.waitForNextPatch();
    const seen = b.state as unknown as typeof room.state;
    expect(seen.players.get(a.sessionId)?.outfitStyle).toBe("outfit-3");
    expect(seen.players.get(b.sessionId)?.outfitStyle).toBe(DEFAULT_AVATAR.outfitStyle);
  });

  it("refuses an unknown outfit style with its own code and no Player", async () => {
    const room = await colyseus.createRoom<ChurchRoom>(ROOM_NAME);
    await colyseus.connectTo(room, options("Host"));
    await expect(
      colyseus.connectTo(
        room,
        options("Ann", { bodyPreset: "man", outfitColor: "gold", outfitStyle: "x" }),
      ),
    ).rejects.toThrow(INVALID_AVATAR_MESSAGE);
    expect(room.state.players.size).toBe(1);
  });

  it("still reports a bad token as a bad token, even with a bad outfit style", async () => {
    const room = await colyseus.createRoom<ChurchRoom>(ROOM_NAME);
    await colyseus.connectTo(room, options("Host"));
    await expect(
      colyseus.connectTo(room, {
        token: "forged.token",
        name: "Ann",
        avatar: { bodyPreset: "man", outfitColor: "gold", outfitStyle: "x" },
      }),
    ).rejects.toThrow(INVALID_TOKEN_MESSAGE);
  });

  it("stores a valid avatar and shows it to a second client", async () => {
    const room = await colyseus.createRoom<ChurchRoom>(ROOM_NAME);
    const a = await colyseus.connectTo(
      room,
      options("Ann", { bodyPreset: "child", outfitColor: "plum" }),
    );
    const b = await colyseus.connectTo(
      room,
      options("Bob", { bodyPreset: "woman", outfitColor: "sky" }),
    );
    await room.waitForNextPatch();
    for (const client of [a, b]) {
      const seen = client.state as unknown as typeof room.state;
      expect(seen.players.get(a.sessionId)?.bodyPreset).toBe("child");
      expect(seen.players.get(a.sessionId)?.outfitColor).toBe("plum");
      expect(seen.players.get(b.sessionId)?.bodyPreset).toBe("woman");
      expect(seen.players.get(b.sessionId)?.outfitColor).toBe("sky");
    }
  });

  it("refuses an unknown preset or color with its own code and no Player", async () => {
    const room = await colyseus.createRoom<ChurchRoom>(ROOM_NAME);
    // Someone stays in the room, so a refused join cannot make it dispose.
    await colyseus.connectTo(room, options("Host"));
    await expect(
      colyseus.connectTo(room, options("Ann", { bodyPreset: "robot", outfitColor: "gold" })),
    ).rejects.toThrow(INVALID_AVATAR_MESSAGE);
    await expect(
      colyseus.connectTo(room, options("Ann", { bodyPreset: "man", outfitColor: "#ff0000" })),
    ).rejects.toThrow(INVALID_AVATAR_MESSAGE);
    await expect(colyseus.connectTo(room, options("Ann", "man"))).rejects.toThrow(
      INVALID_AVATAR_MESSAGE,
    );
    expect(room.state.players.size).toBe(1);
  });

  it("still reports a bad token as a bad token, even with a bad avatar", async () => {
    const room = await colyseus.createRoom<ChurchRoom>(ROOM_NAME);
    await colyseus.connectTo(room, options("Host"));
    await expect(
      colyseus.connectTo(room, {
        token: "forged.token",
        name: "Ann",
        avatar: { bodyPreset: "robot", outfitColor: "gold" },
      }),
    ).rejects.toThrow(INVALID_TOKEN_MESSAGE);
  });

  it("ignores extra properties in the avatar payload", async () => {
    const room = await colyseus.createRoom<ChurchRoom>(ROOM_NAME);
    const client = await colyseus.connectTo(
      room,
      options("Ann", {
        bodyPreset: "man",
        outfitColor: "olive",
        outfitStyle: "outfit-2",
        heightScale: 9,
        speed: 99,
      }),
    );
    const player = room.state.players.get(client.sessionId)!;
    expect(player.bodyPreset).toBe("man");
    expect(player.outfitColor).toBe("olive");
    expect(player.outfitStyle).toBe("outfit-2");
    expect(Object.keys(player.toJSON())).not.toContain("heightScale");
  });

  it("gives every preset the same speed limit and spawn rules", async () => {
    const room = await colyseus.createRoom<ChurchRoom>(ROOM_NAME);
    const child = await colyseus.connectTo(
      room,
      options("Ann", { bodyPreset: "child", outfitColor: "gold", outfitStyle: "outfit-2" }),
    );
    const man = await colyseus.connectTo(
      room,
      options("Bob", { bodyPreset: "man", outfitColor: "gold", outfitStyle: "outfit-3" }),
    );
    const results: Record<string, number> = {};
    for (const [label, client] of [
      ["child", child],
      ["man", man],
    ] as const) {
      const player = room.state.players.get(client.sessionId)!;
      const start = { x: player.x, z: player.z };
      await sleep(80);
      // Far too fast for anyone: refused for both, regardless of the preset.
      client.send(MESSAGE.move, {
        x: start.x + 20,
        y: player.y,
        z: start.z,
        rotY: 0,
        anim: "run",
      });
      await sleep(120);
      results[label] = player.x - start.x;
    }
    expect(results.child).toBe(0);
    expect(results.man).toBe(0);
  });
});
