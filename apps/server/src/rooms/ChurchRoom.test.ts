import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { Server } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { ColyseusTestServer } from "@colyseus/testing";
import {
  DEFAULT_AVATAR,
  MAX_PLAYERS_PER_ROOM,
  MESSAGE,
  NAME_NOT_ALLOWED_MESSAGE,
  PLAYER_RADIUS,
  MOVE_MESSAGES_PER_SECOND_LIMIT,
  ROOM_NAME,
  WORLD_AREAS,
  WORLD_BOUNDS,
  spawnPositionFor,
  type PositionCorrection,
} from "@church/shared";
import { config } from "../config";
import { createTextFilter } from "../services/moderation/textFilter";
import { issueGuestToken } from "../services/guestToken";
import { ChurchRoom } from "./ChurchRoom";

// Not the `boot` default (2568), which a running dev server may hold. `boot` ignores a port
// for a Server instance, so the test listens itself.
const TEST_PORT = 2570;

function validOptions(name = "Guest") {
  return { token: issueGuestToken(config.GUEST_TOKEN_SECRET).token, name };
}

describe("ChurchRoom", () => {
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

  it("lets a client join and leave", async () => {
    const room = await colyseus.createRoom<ChurchRoom>(ROOM_NAME);
    const client = await colyseus.connectTo(room, validOptions());
    expect(room.clients.length).toBe(1);

    await client.leave();
    await vi.waitFor(() => expect(room.clients.length).toBe(0));
  });

  it("caps the room at MAX_PLAYERS_PER_ROOM", async () => {
    const room = await colyseus.createRoom<ChurchRoom>(ROOM_NAME);
    expect(room.maxClients).toBe(MAX_PLAYERS_PER_ROOM);
  });

  it("adds a Player at a spawn position on join and removes it on leave", async () => {
    const room = await colyseus.createRoom<ChurchRoom>(ROOM_NAME);
    const client = await colyseus.connectTo(room, validOptions());

    expect(room.state.players.size).toBe(1);
    const player = room.state.players.get(client.sessionId);
    expect(player?.id).toBe(client.sessionId);
    expect(player?.anim).toBe("idle");
    const c = WORLD_AREAS.courtyard;
    expect(player!.x).toBeGreaterThanOrEqual(c.minX);
    expect(player!.x).toBeLessThanOrEqual(c.maxX);
    expect(player!.z).toBeGreaterThanOrEqual(c.minZ);
    expect(player!.z).toBeLessThanOrEqual(c.maxZ);

    await client.leave();
    await vi.waitFor(() => expect(room.state.players.size).toBe(0));
  });

  it("gives two clients different positions", async () => {
    const room = await colyseus.createRoom<ChurchRoom>(ROOM_NAME);
    const a = await colyseus.connectTo(room, validOptions());
    const b = await colyseus.connectTo(room, validOptions());

    const pa = room.state.players.get(a.sessionId)!;
    const pb = room.state.players.get(b.sessionId)!;
    expect([pa.x, pa.z]).not.toEqual([pb.x, pb.z]);
  });

  describe("name and spawn", () => {
    it("stores the normalized name on the Player", async () => {
      const room = await colyseus.createRoom<ChurchRoom>(ROOM_NAME);
      const client = await colyseus.connectTo(room, validOptions("  Mai   Anh "));
      expect(room.state.players.get(client.sessionId)?.name).toBe("Mai Anh");
    });

    it("refuses invalid names and creates no Player", async () => {
      const room = await colyseus.createRoom<ChurchRoom>(ROOM_NAME);
      const names = ["", "a", "x".repeat(21), "<b>x</b>", "<img src=x onerror=alert(1)>"];
      for (const name of names) {
        await expect(colyseus.connectTo(room, validOptions(name))).rejects.toThrow();
      }
      expect(room.state.players.size).toBe(0);
    });

    describe("name filter", () => {
      // A fake list through the room's injection point. The real lists are never used here.
      async function roomWithFakeList() {
        const room = await colyseus.createRoom<ChurchRoom>(ROOM_NAME);
        room.filterText = createTextFilter({ words: ["blorp", "đuxo"], substrings: [] });
        return room;
      }

      it("lets a clean name join", async () => {
        const room = await roomWithFakeList();
        const client = await colyseus.connectTo(room, validOptions("Mai Anh"));
        expect(room.state.players.get(client.sessionId)?.name).toBe("Mai Anh");
      });

      it("refuses a listed name, a look-alike and a name without diacritics", async () => {
        const room = await roomWithFakeList();
        await colyseus.connectTo(room, validOptions("Ann")); // keeps the room alive
        for (const name of ["Blorp", "bl0rp", "Đuxo", "duxo", "b.l.o.r.p"]) {
          await expect(colyseus.connectTo(room, validOptions(name))).rejects.toThrow(
            NAME_NOT_ALLOWED_MESSAGE,
          );
        }
        expect(room.state.players.size).toBe(1);
      });

      it("still reports a bad token as invalid_token, not as a name problem", async () => {
        const room = await roomWithFakeList();
        await colyseus.connectTo(room, validOptions("Ann"));
        await expect(colyseus.connectTo(room, { token: "garbage", name: "blorp" })).rejects.toThrow(
          "invalid_token",
        );
      });
    });

    it("gives each joiner the first free spawn slot", async () => {
      const room = await colyseus.createRoom<ChurchRoom>(ROOM_NAME);
      const a = await colyseus.connectTo(room, validOptions("Ann"));
      const b = await colyseus.connectTo(room, validOptions("Bob"));
      const pa = room.state.players.get(a.sessionId)!;
      const pb = room.state.players.get(b.sessionId)!;
      expect({ x: pa.x, y: pa.y, z: pa.z }).toEqual(spawnPositionFor(0));
      expect({ x: pb.x, y: pb.y, z: pb.z }).toEqual(spawnPositionFor(1));
    });

    it("does not spawn a joiner inside a player left behind by someone leaving", async () => {
      const room = await colyseus.createRoom<ChurchRoom>(ROOM_NAME);
      const a = await colyseus.connectTo(room, validOptions("Ann"));
      const b = await colyseus.connectTo(room, validOptions("Bob"));
      await a.leave();
      await vi.waitFor(() => expect(room.state.players.size).toBe(1));

      const c = await colyseus.connectTo(room, validOptions("Cat"));
      const pb = room.state.players.get(b.sessionId)!;
      const pc = room.state.players.get(c.sessionId)!;
      expect(Math.hypot(pc.x - pb.x, pc.z - pb.z)).toBeGreaterThanOrEqual(2 * PLAYER_RADIUS);
    });
  });

  describe("move", () => {
    const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

    async function joinAndCollect() {
      const room = await colyseus.createRoom<ChurchRoom>(ROOM_NAME);
      const client = await colyseus.connectTo(room, validOptions());
      const corrections: PositionCorrection[] = [];
      client.onMessage(MESSAGE.positionCorrection, (c: PositionCorrection) => corrections.push(c));
      const player = room.state.players.get(client.sessionId)!;
      const spawn = { x: player.x, y: player.y, z: player.z };
      // Past the minimum gap between accepted moves, so the first move is judged on speed.
      await sleep(120);
      return { room, client, player, spawn, corrections };
    }

    it("writes an accepted move to the state", async () => {
      const { client, player, spawn } = await joinAndCollect();
      client.send(MESSAGE.move, { x: spawn.x + 0.5, y: 0, z: spawn.z, rotY: 1.5, anim: "walk" });
      await vi.waitFor(() => expect(player.x).toBeCloseTo(spawn.x + 0.5));
      expect(player.rotY).toBe(1.5);
      expect(player.anim).toBe("walk");
    });

    it("changes nothing for an invalid payload", async () => {
      const { client, player, spawn, corrections } = await joinAndCollect();
      client.send(MESSAGE.move, { x: "far", y: 0, z: 0, rotY: 0, anim: "walk" });
      client.send(MESSAGE.move, { x: 1, y: 0, z: 0, rotY: 0, anim: "fly" });
      client.send(MESSAGE.move, "hello");
      await sleep(150);
      expect({ x: player.x, y: player.y, z: player.z }).toEqual(spawn);
      expect(player.anim).toBe("idle");
      expect(corrections).toEqual([]);
    });

    it("rejects a too-fast move and sends the last accepted pose back", async () => {
      const { client, player, spawn, corrections } = await joinAndCollect();
      client.send(MESSAGE.move, { x: spawn.x + 0.5, y: 0, z: spawn.z, rotY: 0.7, anim: "walk" });
      await vi.waitFor(() => expect(player.x).toBeCloseTo(spawn.x + 0.5));
      client.send(MESSAGE.move, { x: spawn.x + 25, y: 0, z: spawn.z, rotY: 0, anim: "run" });
      await vi.waitFor(() => expect(corrections.length).toBe(1));
      expect(corrections[0]).toEqual({ x: spawn.x + 0.5, y: 0, z: spawn.z, rotY: 0.7 });
      expect(player.x).toBeCloseTo(spawn.x + 0.5);
      expect(player.anim).toBe("walk");
    });

    it("rejects a position outside the world", async () => {
      const { client, player, spawn, corrections } = await joinAndCollect();
      client.send(MESSAGE.move, { x: WORLD_BOUNDS.maxX + 5, y: 0, z: 0, rotY: 0, anim: "idle" });
      await vi.waitFor(() => expect(corrections.length).toBe(1));
      expect(corrections[0]).toMatchObject(spawn);
      expect(player.x).toBe(spawn.x);
    });

    it("rejects a height outside the allowed range", async () => {
      const { client, corrections } = await joinAndCollect();
      client.send(MESSAGE.move, { x: 0, y: 40, z: 0, rotY: 0, anim: "idle" });
      await vi.waitFor(() => expect(corrections.length).toBe(1));
    });

    it("accepts a flagged teleport into the courtyard, not a far one outside it", async () => {
      const { client, player, corrections } = await joinAndCollect();
      client.send(MESSAGE.move, { x: 12, y: 0, z: 12, rotY: 0, anim: "idle", teleport: true });
      await vi.waitFor(() => expect(player.x).toBe(12));
      await sleep(100);
      client.send(MESSAGE.move, { x: 0, y: 0, z: -40, rotY: 0, anim: "idle", teleport: true });
      await vi.waitFor(() => expect(corrections.length).toBe(1));
      expect(player.z).toBe(12);
    });

    it("drops flooding above the rate limit without answering the extras", async () => {
      const { client, player, spawn, corrections } = await joinAndCollect();
      const flood = MOVE_MESSAGES_PER_SECOND_LIMIT * 4;
      for (let i = 0; i < flood; i++) {
        client.send(MESSAGE.move, { x: spawn.x + 30, y: 0, z: spawn.z, rotY: 0, anim: "run" });
      }
      // The limiter is empty now, so even a valid move is dropped.
      client.send(MESSAGE.move, { x: spawn.x + 0.3, y: 0, z: spawn.z, rotY: 0, anim: "walk" });
      await sleep(400);
      expect(corrections.length).toBeGreaterThan(0);
      expect(corrections.length).toBeLessThanOrEqual(MOVE_MESSAGES_PER_SECOND_LIMIT);
      expect(player.x).toBe(spawn.x);
    });

    it("forgets a client's pose when it leaves", async () => {
      const { room, client } = await joinAndCollect();
      await client.leave();
      await vi.waitFor(() => expect(room.state.players.size).toBe(0));
      expect((room as unknown as { accepted: Map<string, unknown> }).accepted.size).toBe(0);
    });
  });

  describe("auth", () => {
    it("rejects a missing token, garbage token and a token from another secret", async () => {
      const room = await colyseus.createRoom<ChurchRoom>(ROOM_NAME);
      const foreign = issueGuestToken("another-secret-another-secret-123456").token;
      const bad = [
        undefined,
        { name: "Guest" },
        { token: "garbage", name: "Guest" },
        { token: foreign, name: "Guest" },
        { token: validOptions().token, name: "x" },
      ];
      for (const options of bad) {
        await expect(colyseus.connectTo(room, options)).rejects.toThrow();
      }
      expect(room.clients.length).toBe(0);
      expect(room.state.players.size).toBe(0);
    });

    it("keeps the guest id on the server and out of Player state", async () => {
      const room = await colyseus.createRoom<ChurchRoom>(ROOM_NAME);
      const options = validOptions();
      const client = await colyseus.connectTo(room, options);
      const serverClient = room.clients.find((c) => c.sessionId === client.sessionId);
      expect(serverClient?.auth).toEqual({
        guestId: expect.any(String),
        name: "Guest",
        avatar: DEFAULT_AVATAR,
        isAccount: false,
      });
      const player = room.state.players.get(client.sessionId)!;
      expect(JSON.stringify(player.toJSON())).not.toContain(serverClient!.auth.guestId);
    });
  });
  describe("presence and reconnect", () => {
    const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

    async function join(grace = 0.4) {
      const room = await colyseus.createRoom<ChurchRoom>(ROOM_NAME);
      room.reconnectGraceSeconds = grace;
      const client = await colyseus.connectTo(room, validOptions());
      return { room, client };
    }

    it("removes the player at once on a normal leave", async () => {
      const { room, client } = await join(30);
      await client.leave();
      await vi.waitFor(() => expect(room.state.players.size).toBe(0), { timeout: 1000 });
    });

    it("keeps the same Player and position when the client reconnects inside the window", async () => {
      const { room, client } = await join(5);
      await sleep(120);
      const sessionId = client.sessionId;
      const spawn = room.state.players.get(sessionId)!;
      const target = { x: spawn.x + 0.5, z: spawn.z };
      client.send(MESSAGE.move, { ...target, y: spawn.y, rotY: 0.5, anim: "walk" });
      await vi.waitFor(() => expect(room.state.players.get(sessionId)?.x).toBeCloseTo(target.x));

      client.reconnection.minUptime = 0;
      let reconnected = false;
      client.onReconnect(() => (reconnected = true));
      void client.leave(false); // a drop, not a consented leave
      await vi.waitFor(() => expect(reconnected).toBe(true), { timeout: 3000 });

      expect(client.sessionId).toBe(sessionId);
      expect(room.state.players.size).toBe(1);
      const player = room.state.players.get(sessionId)!;
      expect(player.x).toBeCloseTo(target.x);
      expect(player.z).toBeCloseTo(target.z);
      expect(room.clients.length).toBe(1);
    });

    it("keeps a dropped player during the window and removes it after", async () => {
      const { room, client } = await join(0.5);
      client.reconnection.enabled = false;
      await client.leave(false);
      await sleep(150);
      expect(room.state.players.size).toBe(1);
      await vi.waitFor(() => expect(room.state.players.size).toBe(0), { timeout: 2000 });
      expect((room as unknown as { accepted: Map<string, unknown> }).accepted.size).toBe(0);
    });

    it("stays consistent when two clients leave at the same moment", async () => {
      const room = await colyseus.createRoom<ChurchRoom>(ROOM_NAME);
      const a = await colyseus.connectTo(room, validOptions());
      const b = await colyseus.connectTo(room, validOptions());
      const c = await colyseus.connectTo(room, validOptions());
      await Promise.all([a.leave(), b.leave()]);
      await vi.waitFor(() => expect(room.state.players.size).toBe(1));
      expect(room.state.players.has(c.sessionId)).toBe(true);
      expect(room.clients.length).toBe(1);
    });
  });
});
