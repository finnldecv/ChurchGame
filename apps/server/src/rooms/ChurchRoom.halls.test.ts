import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// Set before config.ts is first imported: capacity 2 so "room full" needs only a few clients.
vi.hoisted(() => {
  process.env.MAX_PLAYERS_PER_ROOM_OVERRIDE = "2";
});

import { Server } from "@colyseus/core";
import type { Room as SdkRoom } from "@colyseus/sdk";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { ColyseusTestServer } from "@colyseus/testing";
import { ROOM_NAME } from "@church/shared";
import { config } from "../config";
import { issueGuestToken } from "../services/guestToken";
import { ChurchRoom } from "./ChurchRoom";

// Its own port and its own server, so the live rooms of other test files cannot change the
// hall numbers here.
const TEST_PORT = 2571;

function validOptions() {
  return { token: issueGuestToken(config.GUEST_TOKEN_SECRET).token, name: "Guest" };
}

describe("halls and capacity", () => {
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

  it("reads the capacity from config (dev override)", async () => {
    expect(config.MAX_PLAYERS_PER_ROOM).toBe(2);
    const room = await colyseus.createRoom<ChurchRoom>(ROOM_NAME);
    expect(room.maxClients).toBe(2);
    await room.disconnect();
  });

  it("numbers halls from 1, never reuses a live number, and frees a number on dispose", async () => {
    const first = await colyseus.createRoom<ChurchRoom>(ROOM_NAME);
    expect(first.state.hall).toBe(1);
    expect(first.metadata).toEqual({ hall: 1 });

    const second = await colyseus.createRoom<ChurchRoom>(ROOM_NAME);
    expect(second.state.hall).toBe(2);

    await first.disconnect();
    await vi.waitFor(async () => {
      const third = await colyseus.createRoom<ChurchRoom>(ROOM_NAME);
      expect(third.state.hall).toBe(1);
      await third.disconnect();
    });
    await second.disconnect();
  });

  it("opens a new hall when the first is full, and never exceeds capacity", async () => {
    const clients: SdkRoom[] = [];
    for (let i = 0; i < 5; i++) {
      clients.push(await colyseus.sdk.joinOrCreate(ROOM_NAME, validOptions()));
    }
    const byRoom = new Map<string, number>();
    for (const client of clients) byRoom.set(client.roomId, (byRoom.get(client.roomId) ?? 0) + 1);

    expect(byRoom.size).toBe(3);
    for (const count of byRoom.values()) expect(count).toBeLessThanOrEqual(2);
    await vi.waitFor(() => {
      const seen = clients.map((client) => (client.state as { hall: number }).hall);
      expect(new Set(seen).size).toBe(3);
      expect(Math.min(...seen)).toBeGreaterThanOrEqual(1);
    });
    await Promise.all(clients.map((client) => client.leave()));
  });
});
