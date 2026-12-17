import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { Server } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { boot, type ColyseusTestServer } from "@colyseus/testing";
import { MAX_PLAYERS_PER_ROOM, ROOM_NAME } from "@church/shared";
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
});
