import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { Server } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { ColyseusTestServer } from "@colyseus/testing";
import { EMOTES, EMOTE_RATE_LIMIT_BURST, MESSAGE, ROOM_NAME } from "@church/shared";
import { config } from "../config";
import { issueGuestToken } from "../services/guestToken";
import { ChurchRoom } from "./ChurchRoom";

// Own port: the other room tests use 2570 to 2574.
const TEST_PORT = 2575;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function guest(name: string) {
  return { token: issueGuestToken(config.GUEST_TOKEN_SECRET).token, name };
}

describe("ChurchRoom emotes", () => {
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

  /** A room with Ann (A) and Bob (B). Timed emotes last 0.5 s by default so tests stay quick but not racy. */
  async function setup(timedSeconds = 0.5) {
    const room = await colyseus.createRoom<ChurchRoom>(ROOM_NAME);
    room.emoteDurations = { wave: timedSeconds, bow: timedSeconds };
    const a = await colyseus.connectTo(room, guest("Ann"));
    const b = await colyseus.connectTo(room, guest("Bob"));
    const playerA = room.state.players.get(a.sessionId)!;
    const spawn = { x: playerA.x, y: playerA.y, z: playerA.z };
    // Past the minimum gap between accepted moves.
    await sleep(120);
    const move = (dx: number, anim: "idle" | "walk" | "run" = "idle", dz = 0) =>
      a.send(MESSAGE.move, { x: spawn.x + dx, y: spawn.y, z: spawn.z + dz, rotY: 0, anim });
    return { room, a, b, playerA, spawn, move };
  }

  it.each([...EMOTES])("%s sets Player.emote", async (emote) => {
    const { a, playerA } = await setup();
    a.send(MESSAGE.emote, { emote });
    await vi.waitFor(() => expect(playerA.emote).toBe(emote));
  });

  it("a second client sees the emote in state, and it clears for them too", async () => {
    const { a, b } = await setup();
    a.send(MESSAGE.emote, { emote: "wave" });
    await vi.waitFor(() => expect(b.state.players.get(a.sessionId)?.emote).toBe("wave"));
    await vi.waitFor(() => expect(b.state.players.get(a.sessionId)?.emote).toBe(""));
  });

  it("a timed emote clears itself after its duration", async () => {
    // Long enough that a slow, loaded machine still sees it running before it ends.
    const { room, a, playerA } = await setup(0.8);
    a.send(MESSAGE.emote, { emote: "bow" });
    await vi.waitFor(() => expect(playerA.emote).toBe("bow"));
    expect(room.liveEmoteTimers).toBe(1);
    await vi.waitFor(() => expect(playerA.emote).toBe(""), { timeout: 3000 });
    expect(room.liveEmoteTimers).toBe(0);
  });

  it("a held emote stays until an accepted move beyond the distance", async () => {
    const { room, a, playerA, move } = await setup();
    a.send(MESSAGE.emote, { emote: "pray" });
    await vi.waitFor(() => expect(playerA.emote).toBe("pray"));
    expect(room.liveEmoteTimers).toBe(0);
    await sleep(400); // far longer than a timed emote lasts
    expect(playerA.emote).toBe("pray");
    move(0.6);
    await vi.waitFor(() => expect(playerA.emote).toBe(""));
  });

  it("a small shift does not cancel", async () => {
    const { a, playerA, spawn, move } = await setup();
    a.send(MESSAGE.emote, { emote: "kneel" });
    await vi.waitFor(() => expect(playerA.emote).toBe("kneel"));
    move(0.1);
    await vi.waitFor(() => expect(playerA.x).toBeCloseTo(spawn.x + 0.1));
    expect(playerA.emote).toBe("kneel");
  });

  it("an accepted walk move cancels even a small shift", async () => {
    const { a, playerA, spawn, move } = await setup();
    a.send(MESSAGE.emote, { emote: "pray" });
    await vi.waitFor(() => expect(playerA.emote).toBe("pray"));
    move(0.05, "walk");
    await vi.waitFor(() => expect(playerA.x).toBeCloseTo(spawn.x + 0.05));
    expect(playerA.emote).toBe("");
  });

  it("a rejected move does not cancel", async () => {
    const { a, playerA, spawn, move } = await setup();
    a.send(MESSAGE.emote, { emote: "pray" });
    await vi.waitFor(() => expect(playerA.emote).toBe("pray"));
    move(40, "run"); // far too fast
    await sleep(250);
    expect(playerA.x).toBeCloseTo(spawn.x);
    expect(playerA.emote).toBe("pray");
  });

  it("sending a held emote twice toggles it off", async () => {
    const { a, playerA } = await setup();
    a.send(MESSAGE.emote, { emote: "pray" });
    await vi.waitFor(() => expect(playerA.emote).toBe("pray"));
    a.send(MESSAGE.emote, { emote: "pray" });
    await vi.waitFor(() => expect(playerA.emote).toBe(""));
  });

  it("a new emote replaces the old one and the old timer does not clear the new emote", async () => {
    const { room, a, playerA } = await setup(0.2);
    a.send(MESSAGE.emote, { emote: "wave" });
    await vi.waitFor(() => expect(playerA.emote).toBe("wave"));
    a.send(MESSAGE.emote, { emote: "pray" });
    await vi.waitFor(() => expect(playerA.emote).toBe("pray"));
    expect(room.liveEmoteTimers).toBe(0);
    await sleep(450); // past the old wave timer
    expect(playerA.emote).toBe("pray");
  });

  it("a held emote replaced by a timed one ends by itself", async () => {
    const { a, playerA } = await setup(0.5);
    a.send(MESSAGE.emote, { emote: "kneel" });
    await vi.waitFor(() => expect(playerA.emote).toBe("kneel"));
    a.send(MESSAGE.emote, { emote: "wave" });
    await vi.waitFor(() => expect(playerA.emote).toBe("wave"));
    await vi.waitFor(() => expect(playerA.emote).toBe(""));
  });

  it("a player who leaves has no live timers", async () => {
    const { room, a } = await setup(2.5);
    a.send(MESSAGE.emote, { emote: "wave" });
    await vi.waitFor(() => expect(room.liveEmoteTimers).toBe(1));
    await a.leave();
    await vi.waitFor(() => expect(room.liveEmoteTimers).toBe(0));
    expect(room.state.players.get(a.sessionId)).toBeUndefined();
  });

  it("drops invalid payloads, sit included", async () => {
    const { a, playerA } = await setup();
    for (const payload of [{ emote: "sit" }, { emote: "dance" }, { emote: 7 }, {}, "wave", null]) {
      a.send(MESSAGE.emote, payload);
    }
    await sleep(250);
    expect(playerA.emote).toBe("");
  });

  it("drops a flood beyond the burst", async () => {
    const { a, playerA } = await setup();
    const order = ["pray", "kneel", "pray", "kneel", "pray", "kneel", "pray", "kneel"] as const;
    expect(order.length).toBeGreaterThan(EMOTE_RATE_LIMIT_BURST);
    for (const emote of order) a.send(MESSAGE.emote, { emote });
    await sleep(300);
    // Only the first `burst` messages were handled: pray, kneel, pray.
    expect(playerA.emote).toBe(order[EMOTE_RATE_LIMIT_BURST - 1]);
  });
});
