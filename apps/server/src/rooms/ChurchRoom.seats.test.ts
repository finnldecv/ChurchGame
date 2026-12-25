import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { Server } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { ColyseusTestServer } from "@colyseus/testing";
import {
  MESSAGE,
  ROOM_NAME,
  SEAT_EXIT_DISTANCE,
  SIT_RATE_LIMIT_BURST,
  seatsOfFurniture,
  type PositionCorrection,
  type SitRejected,
} from "@church/shared";
import { config } from "../config";
import { issueGuestToken } from "../services/guestToken";
import { ChurchRoom } from "./ChurchRoom";

// Own port: the other room tests use 2570 to 2575 and 2580.
const TEST_PORT = 2576;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const PEW = "pew:nave-L1";
const BENCH = "bench:garden-1";

function guest(name: string) {
  return { token: issueGuestToken(config.GUEST_TOKEN_SECRET).token, name };
}

// What `connectTo` gives for a `ChurchRoom`: `client.state` is the church state.
const connect = (colyseus: ColyseusTestServer, room: ChurchRoom, name: string) =>
  colyseus.connectTo(room, guest(name));
type Client = Awaited<ReturnType<typeof connect>>;

interface Listening {
  corrections: PositionCorrection[];
  rejections: SitRejected[];
}

function listen(client: Client): Listening {
  const seen: Listening = { corrections: [], rejections: [] };
  client.onMessage(MESSAGE.positionCorrection, (m: PositionCorrection) => seen.corrections.push(m));
  client.onMessage(MESSAGE.sitRejected, (m: SitRejected) => seen.rejections.push(m));
  return seen;
}

describe("ChurchRoom seats", () => {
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

  /**
   * Puts a player at a spot as if their moves had been accepted there. The server does no
   * walking for us, and the pews are far from the spawn point, so tests place players directly.
   */
  function place(room: ChurchRoom, client: Client, x: number, z: number) {
    const player = room.state.players.get(client.sessionId)!;
    player.x = x;
    player.y = 0;
    player.z = z;
    const accepted = (room as unknown as { accepted: Map<string, object> }).accepted;
    // An old stamp: the next move is judged over a full second, not over zero time.
    accepted.set(client.sessionId, { x, y: 0, z, rotY: 0, at: Date.now() - 1000 });
  }

  /** One player standing 1 m in front of seat `n` of a pew or bench. */
  const standBefore = (furnitureId: string, n = 0) => {
    const seat = seatsOfFurniture(furnitureId)[n]!;
    return { x: seat.x, z: seat.z - 1 };
  };

  async function setup(count = 2, furnitureId = PEW) {
    const room = await colyseus.createRoom<ChurchRoom>(ROOM_NAME);
    const clients: Client[] = [];
    const seen: Listening[] = [];
    for (let i = 0; i < count; i++) {
      const client = await connect(colyseus, room, `Guest${i}`);
      seen.push(listen(client));
      const spot = standBefore(furnitureId, furnitureId === PEW ? 2 : 0);
      place(room, client, spot.x, spot.z);
      clients.push(client);
    }
    const player = (client: Client) => room.state.players.get(client.sessionId)!;
    return { room, clients, seen, player };
  }

  const sit = (client: Client, furnitureId = PEW) => client.send(MESSAGE.sit, { furnitureId });

  it("seats a player in a seat of that pew and writes the seat pose", async () => {
    const { room, clients, seen, player } = await setup(1);
    const [a] = clients as [Client];
    sit(a);
    await vi.waitFor(() => expect(player(a).seatId).not.toBe(""));
    const seat = seatsOfFurniture(PEW).find((s) => s.id === player(a).seatId)!;
    expect(seat).toBeDefined();
    expect(room.state.seats.get(seat.id)).toBe(a.sessionId);
    expect(player(a).x).toBeCloseTo(seat.x);
    expect(player(a).y).toBeCloseTo(seat.y);
    expect(player(a).z).toBeCloseTo(seat.z);
    expect(player(a).rotY).toBeCloseTo(seat.rotY);
    expect(player(a).anim).toBe("idle");
    // The client is told where its body goes.
    await vi.waitFor(() => expect(seen[0]!.corrections).toHaveLength(1));
    expect(seen[0]!.corrections[0]!.x).toBeCloseTo(seat.x);
    expect(seen[0]!.corrections[0]!.y).toBeCloseTo(seat.y);
    expect(seen[0]!.rejections).toEqual([]);
  });

  it("picks the free seat nearest the player", async () => {
    const { clients, player } = await setup(1);
    const [a] = clients as [Client];
    sit(a);
    await vi.waitFor(() => expect(player(a).seatId).toBe(seatsOfFurniture(PEW)[2]!.id));
  });

  it("gives a second client a different seat, and the other tab sees both", async () => {
    const { clients, player } = await setup(2);
    const [a, b] = clients as [Client, Client];
    sit(a);
    await vi.waitFor(() => expect(player(a).seatId).not.toBe(""));
    sit(b);
    await vi.waitFor(() => expect(player(b).seatId).not.toBe(""));
    expect(player(b).seatId).not.toBe(player(a).seatId);
    // What B's own copy of the state says about A.
    await vi.waitFor(() => expect(b.state.players.get(a.sessionId)?.seatId).toBe(player(a).seatId));
    await vi.waitFor(() => expect(b.state.seats.size).toBe(2));
  });

  it("tells a third player a full bench is full", async () => {
    const { room, clients, seen, player } = await setup(3, BENCH);
    const [a, b, c] = clients as [Client, Client, Client];
    sit(a, BENCH);
    sit(b, BENCH);
    await vi.waitFor(() => expect(room.state.seats.size).toBe(2));
    sit(c, BENCH);
    await vi.waitFor(() => expect(seen[2]!.rejections).toHaveLength(1));
    expect(seen[2]!.rejections[0]).toEqual({ furnitureId: BENCH, reason: "full" });
    expect(player(c).seatId).toBe("");
    expect(room.state.seats.size).toBe(2);
  });

  it("answers too_far when the player stands 10 m away", async () => {
    const { room, clients, seen, player } = await setup(1);
    const [a] = clients as [Client];
    const seat = seatsOfFurniture(PEW)[0]!;
    place(room, a, seat.x, seat.z + 10);
    sit(a);
    await vi.waitFor(() => expect(seen[0]!.rejections).toHaveLength(1));
    expect(seen[0]!.rejections[0]).toEqual({ furnitureId: PEW, reason: "too_far" });
    expect(player(a).seatId).toBe("");
    expect(room.state.seats.size).toBe(0);
  });

  it("answers unknown for an id that is not a pew or bench", async () => {
    const { clients, seen } = await setup(1);
    const [a] = clients as [Client];
    sit(a, "board:welcome");
    sit(a, "pew:does-not-exist");
    await vi.waitFor(() => expect(seen[0]!.rejections).toHaveLength(2));
    expect(seen[0]!.rejections.map((r) => r.reason)).toEqual(["unknown", "unknown"]);
  });

  it("answers already_seated when sitting twice, and keeps the first seat", async () => {
    const { room, clients, seen, player } = await setup(1);
    const [a] = clients as [Client];
    sit(a);
    await vi.waitFor(() => expect(player(a).seatId).not.toBe(""));
    const first = player(a).seatId;
    sit(a);
    await vi.waitFor(() => expect(seen[0]!.rejections).toHaveLength(1));
    expect(seen[0]!.rejections[0]!.reason).toBe("already_seated");
    expect(player(a).seatId).toBe(first);
    expect(room.state.seats.size).toBe(1);
  });

  it("never takes a seat a client names: a seat id is not a valid payload", async () => {
    const { room, clients, player } = await setup(1);
    const [a] = clients as [Client];
    const wanted = seatsOfFurniture(PEW)[5]!.id;
    a.send(MESSAGE.sit, { furnitureId: PEW, seatId: wanted });
    a.send(MESSAGE.sit, { seatId: wanted });
    a.send(MESSAGE.sit, { furnitureId: wanted });
    await sleep(250);
    expect(room.state.seats.size).toBe(0);
    expect(player(a).seatId).toBe("");
  });

  describe("standing up", () => {
    async function seated() {
      const ctx = await setup(2);
      const [a, b] = ctx.clients as [Client, Client];
      sit(a);
      await vi.waitFor(() => expect(ctx.player(a).seatId).not.toBe(""));
      // The sit just stamped the accepted pose. Age it, as `place` does: otherwise the next move is
      // judged over the few milliseconds since, and 1 m is too fast under about 111 ms.
      const { accepted } = ctx.room as unknown as { accepted: Map<string, { at: number }> };
      accepted.get(a.sessionId)!.at -= 1000;
      return { ...ctx, a, b, seatId: ctx.player(a).seatId };
    }

    it("an accepted move 1 m away frees the seat", async () => {
      const { room, a, player, seatId } = await seated();
      const p = player(a);
      a.send(MESSAGE.move, { x: p.x, y: 0, z: p.z - 1, rotY: 0, anim: "idle" });
      await vi.waitFor(() => expect(player(a).seatId).toBe(""));
      expect(room.state.seats.has(seatId)).toBe(false);
    });

    it("an accepted walk move frees the seat even on the spot", async () => {
      const { room, a, player, seatId } = await seated();
      const p = player(a);
      a.send(MESSAGE.move, { x: p.x, y: p.y, z: p.z, rotY: 0, anim: "walk" });
      await vi.waitFor(() => expect(player(a).seatId).toBe(""));
      expect(room.state.seats.has(seatId)).toBe(false);
    });

    it("a small idle shift keeps the seat", async () => {
      const { room, a, player, seatId } = await seated();
      const { x, y, z } = player(a); // a copy: the player object is live
      a.send(MESSAGE.move, { x: x + 0.1, y, z, rotY: 0, anim: "idle" });
      await vi.waitFor(() => expect(player(a).x).toBeCloseTo(x + 0.1));
      expect(player(a).seatId).toBe(seatId);
      expect(room.state.seats.get(seatId)).toBe(a.sessionId);
    });

    it("a rejected move keeps the seat", async () => {
      const { room, a, player, seatId } = await seated();
      const p = player(a);
      a.send(MESSAGE.move, { x: p.x + 40, y: p.y, z: p.z, rotY: 0, anim: "run" }); // far too fast
      await sleep(250);
      expect(player(a).seatId).toBe(seatId);
      expect(room.state.seats.get(seatId)).toBe(a.sessionId);
    });

    it("stand frees the seat and puts the player at the exit point", async () => {
      const { room, a, seen, player, seatId } = await seated();
      const seat = seatsOfFurniture(PEW).find((s) => s.id === seatId)!;
      a.send(MESSAGE.stand, {});
      await vi.waitFor(() => expect(player(a).seatId).toBe(""));
      expect(room.state.seats.has(seatId)).toBe(false);
      expect(player(a).x).toBeCloseTo(seat.exitX);
      expect(player(a).z).toBeCloseTo(seat.exitZ);
      expect(player(a).y).toBeCloseTo(0);
      expect(Math.hypot(player(a).x - seat.x, player(a).z - seat.z)).toBeCloseTo(
        SEAT_EXIT_DISTANCE,
      );
      await vi.waitFor(() => expect(seen[0]!.corrections).toHaveLength(2));
      expect(seen[0]!.corrections[1]!.x).toBeCloseTo(seat.exitX);
      expect(seen[0]!.corrections[1]!.z).toBeCloseTo(seat.exitZ);
    });

    it("another player can take the seat at once after a stand", async () => {
      const { room, a, b, player, seatId } = await seated();
      // B stands where only that seat (nearest) is wanted: right in front of it.
      const seat = seatsOfFurniture(PEW).find((s) => s.id === seatId)!;
      place(room, b, seat.x, seat.z - 0.5);
      a.send(MESSAGE.stand, {});
      await vi.waitFor(() => expect(player(a).seatId).toBe(""));
      sit(b);
      await vi.waitFor(() => expect(player(b).seatId).toBe(seatId));
    });

    it("the next move from the exit point is accepted", async () => {
      const { a, player, seatId } = await seated();
      const seat = seatsOfFurniture(PEW).find((s) => s.id === seatId)!;
      a.send(MESSAGE.stand, {});
      await vi.waitFor(() => expect(player(a).seatId).toBe(""));
      await sleep(120);
      a.send(MESSAGE.move, {
        x: seat.exitX + 0.5,
        y: 0,
        z: seat.exitZ,
        rotY: 1,
        anim: "walk",
      });
      await vi.waitFor(() => expect(player(a).x).toBeCloseTo(seat.exitX + 0.5));
    });

    it("stand while not seated does nothing", async () => {
      const { room, clients, seen, player } = await setup(1);
      const [a] = clients as [Client];
      const before = { x: player(a).x, z: player(a).z };
      a.send(MESSAGE.stand, {});
      await sleep(250);
      expect(seen[0]!.corrections).toEqual([]);
      expect(player(a).x).toBe(before.x);
      expect(player(a).z).toBe(before.z);
      expect(room.state.seats.size).toBe(0);
    });

    it("drops invalid stand payloads", async () => {
      const { a, player, seatId } = await seated();
      for (const payload of [{ seatId: "x" }, null, "stand", 3]) a.send(MESSAGE.stand, payload);
      await sleep(250);
      expect(player(a).seatId).toBe(seatId);
    });
  });

  it("ignores an emote while seated", async () => {
    const { clients, player } = await setup(1);
    const [a] = clients as [Client];
    sit(a);
    await vi.waitFor(() => expect(player(a).seatId).not.toBe(""));
    a.send(MESSAGE.emote, { emote: "pray" });
    await sleep(250);
    expect(player(a).emote).toBe("");
  });

  it("sitting ends a running emote", async () => {
    const { clients, player } = await setup(1);
    const [a] = clients as [Client];
    a.send(MESSAGE.emote, { emote: "pray" });
    await vi.waitFor(() => expect(player(a).emote).toBe("pray"));
    sit(a);
    await vi.waitFor(() => expect(player(a).seatId).not.toBe(""));
    expect(player(a).emote).toBe("");
  });

  describe("leaving", () => {
    it("frees the seat when the player leaves", async () => {
      const { room, clients, player } = await setup(2);
      const [a, b] = clients as [Client, Client];
      sit(a);
      await vi.waitFor(() => expect(player(a).seatId).not.toBe(""));
      await a.leave();
      await vi.waitFor(() => expect(room.state.seats.size).toBe(0));
      expect(room.state.players.has(a.sessionId)).toBe(false);
      // The other tab sees the seat free.
      await vi.waitFor(() => expect(b.state.seats.size).toBe(0));
    });

    it("keeps the seat while a dropped player may still come back", async () => {
      const { room, clients, player } = await setup(1);
      const [a] = clients as [Client];
      room.reconnectGraceSeconds = 5;
      sit(a);
      await vi.waitFor(() => expect(player(a).seatId).not.toBe(""));
      const seatId = player(a).seatId;
      a.reconnection.minUptime = 0;
      let reconnected = false;
      a.onReconnect(() => (reconnected = true));
      void a.leave(false); // a drop, not a consented leave
      await vi.waitFor(() => expect(reconnected).toBe(true), { timeout: 3000 });
      expect(room.state.seats.get(seatId)).toBe(a.sessionId);
      expect(room.state.players.get(a.sessionId)?.seatId).toBe(seatId);
    });

    it("frees the seat once the reconnect window is over", async () => {
      const { room, clients, player } = await setup(1);
      const [a] = clients as [Client];
      room.reconnectGraceSeconds = 0.4;
      sit(a);
      await vi.waitFor(() => expect(player(a).seatId).not.toBe(""));
      a.reconnection.enabled = false;
      await a.leave(false);
      await sleep(150);
      expect(room.state.seats.size).toBe(1);
      await vi.waitFor(() => expect(room.state.seats.size).toBe(0), { timeout: 2500 });
    });
  });

  describe("races", () => {
    it("20 clients sending sit for one 6-seat pew at once: exactly 6 seated, 14 refused", async () => {
      const { room, clients, seen, player } = await setup(20);
      for (const client of clients) sit(client);
      await vi.waitFor(() => expect(room.state.seats.size).toBe(6));
      await vi.waitFor(() => {
        expect(seen.reduce((n, s) => n + s.rejections.length, 0)).toBe(14);
      });
      const seatIds = clients.map((c) => player(c).seatId).filter((id) => id !== "");
      expect(seatIds).toHaveLength(6);
      expect(new Set(seatIds).size).toBe(6);
      expect(seen.flatMap((s) => s.rejections).every((r) => r.reason === "full")).toBe(true);
      // The map and the players agree, both ways.
      room.state.seats.forEach((owner, seatId) => {
        expect(room.state.players.get(owner)?.seatId).toBe(seatId);
      });
    });
  });

  describe("input checks", () => {
    it("drops invalid sit payloads", async () => {
      const { room, clients, seen } = await setup(1);
      const [a] = clients as [Client];
      for (const payload of [{}, { furnitureId: "" }, { furnitureId: 4 }, null, "pew", []]) {
        a.send(MESSAGE.sit, payload);
      }
      await sleep(250);
      expect(room.state.seats.size).toBe(0);
      // A bad payload gets no answer at all.
      expect(seen[0]!.rejections).toEqual([]);
    });

    it("drops a flood of sit and stand beyond the burst", async () => {
      const { clients, player } = await setup(1);
      const [a] = clients as [Client];
      // sit, stand, sit, stand, ...: if every message were handled the player would end standing.
      for (let i = 0; i < SIT_RATE_LIMIT_BURST + 5; i++) {
        if (i % 2 === 0) sit(a);
        else a.send(MESSAGE.stand, {});
      }
      await sleep(300);
      // Only the first `burst` (3) were handled: sit, stand, sit.
      expect(player(a).seatId).not.toBe("");
    });
  });
});
