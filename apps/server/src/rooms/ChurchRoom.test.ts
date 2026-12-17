import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { Server } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { ColyseusTestServer } from "@colyseus/testing";
import { MAX_PLAYERS_PER_ROOM, ROOM_NAME, WORLD_AREAS, spawnPositionFor } from "@church/shared";
import { config } from "../config";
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

    it("uses spawnPositionFor with the current player count", async () => {
      const room = await colyseus.createRoom<ChurchRoom>(ROOM_NAME);
      const a = await colyseus.connectTo(room, validOptions("Ann"));
      const b = await colyseus.connectTo(room, validOptions("Bob"));
      const pa = room.state.players.get(a.sessionId)!;
      const pb = room.state.players.get(b.sessionId)!;
      expect({ x: pa.x, y: pa.y, z: pa.z }).toEqual(spawnPositionFor(0));
      expect({ x: pb.x, y: pb.y, z: pb.z }).toEqual(spawnPositionFor(1));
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
      expect(serverClient?.auth).toEqual({ guestId: expect.any(String), name: "Guest" });
      const player = room.state.players.get(client.sessionId)!;
      expect(JSON.stringify(player.toJSON())).not.toContain(serverClient!.auth.guestId);
    });
  });
});
