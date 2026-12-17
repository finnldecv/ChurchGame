import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { Server } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { boot, type ColyseusTestServer } from "@colyseus/testing";
import { MAX_PLAYERS_PER_ROOM, ROOM_NAME, WORLD_AREAS } from "@church/shared";
import { ChurchRoom } from "./ChurchRoom";

describe("ChurchRoom", () => {
  let colyseus: ColyseusTestServer;

  beforeAll(async () => {
    const server = new Server({ transport: new WebSocketTransport() });
    server.define(ROOM_NAME, ChurchRoom);
    colyseus = await boot(server);
  });

  afterAll(async () => {
    await colyseus.shutdown();
  });

  it("lets a client join and leave", async () => {
    const room = await colyseus.createRoom<ChurchRoom>(ROOM_NAME);
    const client = await colyseus.connectTo(room);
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
    const client = await colyseus.connectTo(room);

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
    const a = await colyseus.connectTo(room);
    const b = await colyseus.connectTo(room);

    const pa = room.state.players.get(a.sessionId)!;
    const pb = room.state.players.get(b.sessionId)!;
    expect([pa.x, pa.z]).not.toEqual([pb.x, pb.z]);
  });
});
