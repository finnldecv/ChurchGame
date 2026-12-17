import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { Server } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { ColyseusTestServer } from "@colyseus/testing";
import {
  BLOCK_LIST_MAX,
  MESSAGE,
  ROOM_NAME,
  userKeySchema,
  type ChatMessage,
  type HiddenPlayers,
} from "@church/shared";
import { config } from "../config";
import { issueGuestToken } from "../services/guestToken";
import { createChatGuard } from "../services/moderation/chatGuard";
import { ChurchRoom } from "./ChurchRoom";
import type { ChurchState } from "./schema/ChurchState";

// Own port: the other room tests use 2570 to 2572.
const TEST_PORT = 2573;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Join options for one guest. Reuse the result to join as the same guest again. */
function guest(name: string) {
  return { token: issueGuestToken(config.GUEST_TOKEN_SECRET).token, name };
}

describe("ChurchRoom mute and block", () => {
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

  type TestRoom = { state: ChurchState };
  type TestClient = Awaited<ReturnType<ColyseusTestServer["connectTo"]>>;

  /** Starts listening for the two server → client messages on a client. */
  function listen(client: Pick<TestClient, "onMessage">) {
    const seen = { chat: [] as ChatMessage[], hidden: [] as HiddenPlayers[] };
    client.onMessage(MESSAGE.chatMessage, (m: ChatMessage) => seen.chat.push(m));
    client.onMessage(MESSAGE.hiddenPlayers, (m: HiddenPlayers) => seen.hidden.push(m));
    return seen;
  }

  const keyOf = (room: TestRoom, client: { sessionId: string }) =>
    room.state.players.get(client.sessionId)!.userKey;

  /** Three guests in one room, A, B and C, each listening. */
  async function setup() {
    const room = await colyseus.createRoom<ChurchRoom>(ROOM_NAME);
    // No slow mode, so tests can chat freely.
    room.chatGuard = createChatGuard({ slowModeSeconds: () => 0 });
    const optionsB = guest("Bob");
    const a = await colyseus.connectTo(room, guest("Ann"));
    const b = await colyseus.connectTo(room, optionsB);
    const c = await colyseus.connectTo(room, guest("Cy"));
    return {
      room,
      a,
      b,
      c,
      optionsB,
      seen: { a: listen(a), b: listen(b), c: listen(c) },
    };
  }

  /** Sends one message from `from` and waits until `witness` has received it. */
  async function say(
    from: Pick<TestClient, "send">,
    text: string,
    witness: ReturnType<typeof listen>,
  ) {
    const before = witness.chat.length;
    from.send(MESSAGE.chat, { text });
    await vi.waitFor(() => expect(witness.chat.length).toBe(before + 1));
  }

  it("gives each guest a stable public key, shared by two sessions of one guest", async () => {
    const room = await colyseus.createRoom<ChurchRoom>(ROOM_NAME);
    const options = guest("Ann");
    const first = await colyseus.connectTo(room, options);
    const second = await colyseus.connectTo(room, options);
    const other = await colyseus.connectTo(room, guest("Bob"));
    expect(userKeySchema.safeParse(keyOf(room, first)).success).toBe(true);
    expect(keyOf(room, first)).toBe(keyOf(room, second));
    expect(keyOf(room, other)).not.toBe(keyOf(room, first));
    expect(first.sessionId).not.toBe(second.sessionId);
  });

  it("mute: the muter loses the muted player's chat; the muted player still gets the muter's", async () => {
    const { room, a, b, seen } = await setup();
    a.send(MESSAGE.blockList, { entries: [{ key: keyOf(room, b), mode: "mute" }] });
    await sleep(100);

    b.send(MESSAGE.chat, { text: "from bob" });
    await vi.waitFor(() => expect(seen.c.chat.length).toBe(1));
    await sleep(100);
    expect(seen.a.chat).toEqual([]);
    expect(seen.b.chat.length).toBe(1); // the sender hears themselves

    await say(a, "from ann", seen.b);
    expect(seen.c.chat.map((m) => m.text)).toEqual(["from bob", "from ann"]);
    // A mute hides nobody.
    expect(seen.a.hidden).toEqual([]);
    expect(seen.b.hidden).toEqual([]);
  });

  it("block: neither gets the other's chat, both hide the other, C is unaffected", async () => {
    const { room, a, b, seen } = await setup();
    a.send(MESSAGE.blockList, { entries: [{ key: keyOf(room, b), mode: "block" }] });
    await vi.waitFor(() => expect(seen.a.hidden.length).toBe(1));
    await vi.waitFor(() => expect(seen.b.hidden.length).toBe(1));
    expect(seen.a.hidden[0]).toEqual({ ids: [b.sessionId] });
    expect(seen.b.hidden[0]).toEqual({ ids: [a.sessionId] });
    expect(seen.c.hidden).toEqual([]);

    b.send(MESSAGE.chat, { text: "from bob" });
    await vi.waitFor(() => expect(seen.c.chat.length).toBe(1));
    await say(a, "from ann", seen.c);
    await sleep(100);
    expect(seen.a.chat.map((m) => m.text)).toEqual(["from ann"]);
    expect(seen.b.chat.map((m) => m.text)).toEqual(["from bob"]);
    expect(seen.c.chat.map((m) => m.text)).toEqual(["from bob", "from ann"]);
  });

  it("names only session ids: no message says who blocked whom", async () => {
    const { room, a, b, seen } = await setup();
    a.send(MESSAGE.blockList, { entries: [{ key: keyOf(room, b), mode: "block" }] });
    await vi.waitFor(() => expect(seen.b.hidden.length).toBe(1));
    for (const message of [...seen.a.hidden, ...seen.b.hidden]) {
      expect(Object.keys(message)).toEqual(["ids"]);
    }
    expect(JSON.stringify(seen.b.hidden)).not.toContain(keyOf(room, a));
  });

  it("unblocking restores chat and clears the hidden list", async () => {
    const { room, a, b, seen } = await setup();
    a.send(MESSAGE.blockList, { entries: [{ key: keyOf(room, b), mode: "block" }] });
    await vi.waitFor(() => expect(seen.b.hidden.length).toBe(1));
    a.send(MESSAGE.blockList, { entries: [] });
    await vi.waitFor(() => expect(seen.a.hidden.length).toBe(2));
    await vi.waitFor(() => expect(seen.b.hidden.length).toBe(2));
    expect(seen.a.hidden[1]).toEqual({ ids: [] });
    expect(seen.b.hidden[1]).toEqual({ ids: [] });

    await say(b, "hello again", seen.a);
    await say(a, "hi bob", seen.b);
    expect(seen.c.chat.length).toBe(2);
  });

  it("a blocked guest who rejoins with a new session id is still hidden", async () => {
    const { room, a, b, optionsB, seen } = await setup();
    const key = keyOf(room, b);
    a.send(MESSAGE.blockList, { entries: [{ key, mode: "block" }] });
    await vi.waitFor(() => expect(seen.a.hidden.length).toBe(1));

    await b.leave();
    await vi.waitFor(() => expect(seen.a.hidden.length).toBe(2));
    expect(seen.a.hidden[1]).toEqual({ ids: [] });

    const b2 = await colyseus.connectTo(room, optionsB);
    const seenB2 = listen(b2);
    expect(b2.sessionId).not.toBe(b.sessionId);
    expect(keyOf(room, b2)).toBe(key);
    await vi.waitFor(() => expect(seen.a.hidden.length).toBe(3));
    expect(seen.a.hidden[2]).toEqual({ ids: [b2.sessionId] });
    // The rejoined guest's device sends its (empty) list; the answer repeats who is hidden.
    b2.send(MESSAGE.blockList, { entries: [] });
    await vi.waitFor(() => expect(seenB2.hidden.length).toBeGreaterThan(0));
    expect(seenB2.hidden[seenB2.hidden.length - 1]).toEqual({ ids: [a.sessionId] });

    // The device re-sends the same list after rejoining: nothing changed, nothing is sent.
    a.send(MESSAGE.blockList, { entries: [{ key, mode: "block" }] });
    await sleep(150);
    expect(seen.a.hidden.length).toBe(3);
  });

  it("sends hiddenPlayers only when the set changed", async () => {
    const { room, a, b, seen } = await setup();
    const entries = [{ key: keyOf(room, b), mode: "block" }];
    a.send(MESSAGE.blockList, { entries });
    await vi.waitFor(() => expect(seen.a.hidden.length).toBe(1));
    a.send(MESSAGE.blockList, { entries });
    a.send(MESSAGE.blockList, { entries });
    await sleep(150);
    expect(seen.a.hidden.length).toBe(1);
    expect(seen.b.hidden.length).toBe(1);
  });

  it("ignores the own key, bad entries and malformed messages", async () => {
    const { room, a, seen } = await setup();
    a.send(MESSAGE.blockList, {
      entries: [{ key: keyOf(room, a), mode: "block" }, { key: "short", mode: "block" }, 5, null],
    });
    a.send(MESSAGE.blockList, "garbage");
    a.send(MESSAGE.blockList, { entries: "no" });
    await sleep(150);
    expect(seen.a.hidden).toEqual([]);
  });

  it("truncates an oversize list, so an entry past the maximum does nothing", async () => {
    const { room, a, b, seen } = await setup();
    const filler = Array.from({ length: BLOCK_LIST_MAX }, (_, i) => ({
      key: `${String(i).padStart(22, "z")}`,
      mode: "mute",
    }));
    a.send(MESSAGE.blockList, { entries: [...filler, { key: keyOf(room, b), mode: "block" }] });
    await sleep(150);
    expect(seen.a.hidden).toEqual([]);

    // A list over twice the maximum is refused whole.
    const huge = Array.from({ length: BLOCK_LIST_MAX * 2 + 1 }, () => ({}));
    a.send(MESSAGE.blockList, { entries: huge });
    await sleep(100);
    expect(seen.a.hidden).toEqual([]);
  });

  it("rate limits blockList messages", async () => {
    const { room, a, b, seen } = await setup();
    const key = keyOf(room, b);
    // Burst of 5 passes (block, unblock, block, unblock, block); the sixth is dropped.
    for (let i = 0; i < 6; i += 1) {
      a.send(MESSAGE.blockList, { entries: i % 2 === 0 ? [{ key, mode: "block" }] : [] });
    }
    await sleep(250);
    // Odd count of accepted messages: ends blocked, not unblocked by the dropped sixth (empty).
    const last = seen.a.hidden[seen.a.hidden.length - 1];
    expect(last).toEqual({ ids: [b.sessionId] });
  });
});
