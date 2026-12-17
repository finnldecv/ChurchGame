import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { Server } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { ColyseusTestServer } from "@colyseus/testing";
import {
  CHAT_MAX_LENGTH,
  CHAT_RATE_LIMIT_BURST,
  MESSAGE,
  ROOM_NAME,
  type ChatMessage,
  type ChatRejected,
} from "@church/shared";
import { config } from "../config";
import { issueGuestToken } from "../services/guestToken";
import { createChatGuard } from "../services/moderation/chatGuard";
import { createTextFilter } from "../services/moderation/textFilter";
import { ChurchRoom } from "./ChurchRoom";

// Own port: the other room tests use 2570 and 2571 or more.
const TEST_PORT = 2572;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function validOptions(name: string) {
  return { token: issueGuestToken(config.GUEST_TOKEN_SECRET).token, name };
}

describe("ChurchRoom chat", () => {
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

  /** A room with a fake word list and two listening clients, A ("Ann") and B ("Bob"). */
  async function setup(slowModeSeconds = 0) {
    const room = await colyseus.createRoom<ChurchRoom>(ROOM_NAME);
    room.filterText = createTextFilter({ words: ["blorp"], substrings: [] });
    room.chatGuard = createChatGuard({ slowModeSeconds: () => slowModeSeconds });
    const a = await colyseus.connectTo(room, validOptions("Ann"));
    const b = await colyseus.connectTo(room, validOptions("Bob"));
    const log = { aMessages: [] as ChatMessage[], bMessages: [] as ChatMessage[] };
    const rejections = { a: [] as ChatRejected[], b: [] as ChatRejected[] };
    a.onMessage(MESSAGE.chatMessage, (m: ChatMessage) => log.aMessages.push(m));
    b.onMessage(MESSAGE.chatMessage, (m: ChatMessage) => log.bMessages.push(m));
    a.onMessage(MESSAGE.chatRejected, (m: ChatRejected) => rejections.a.push(m));
    b.onMessage(MESSAGE.chatRejected, (m: ChatRejected) => rejections.b.push(m));
    return { room, a, b, log, rejections };
  }

  it("delivers a message to every client, the sender included, with the server's name", async () => {
    const { a, b, log } = await setup();
    a.send(MESSAGE.chat, { text: "  hello   there " });
    await vi.waitFor(() => expect(log.bMessages.length).toBe(1));
    await vi.waitFor(() => expect(log.aMessages.length).toBe(1));
    expect(log.bMessages[0]).toMatchObject({
      senderId: a.sessionId,
      name: "Ann",
      text: "hello there",
    });
    expect(log.aMessages[0]).toEqual(log.bMessages[0]);
    expect(typeof log.bMessages[0]!.at).toBe("number");
    expect(log.bMessages[0]!.id).toBe("1");
    b.send(MESSAGE.chat, { text: "hi Ann" });
    await vi.waitFor(() => expect(log.aMessages.length).toBe(2));
    expect(log.aMessages[1]).toMatchObject({ id: "2", name: "Bob", senderId: b.sessionId });
  });

  it("delivers a listed word masked, to both", async () => {
    const { a, log } = await setup();
    a.send(MESSAGE.chat, { text: "oh blorp no" });
    await vi.waitFor(() => expect(log.bMessages.length).toBe(1));
    await vi.waitFor(() => expect(log.aMessages.length).toBe(1));
    expect(log.bMessages[0]!.text).toBe("oh ***** no");
    expect(log.aMessages[0]!.text).toBe("oh ***** no");
  });

  it("ignores a spoofed name or sender id in the payload", async () => {
    const { a, log } = await setup();
    a.send(MESSAGE.chat, { text: "hi", name: "Admin", senderId: "someone-else", at: 5 });
    await vi.waitFor(() => expect(log.bMessages.length).toBe(1));
    expect(log.bMessages[0]).toMatchObject({ name: "Ann", senderId: a.sessionId });
    expect(log.bMessages[0]!.at).toBeGreaterThan(5);
  });

  it("tells only the sender about a rejected message, and delivers nothing", async () => {
    const cases: Array<[string, string, ChatRejected["reason"]]> = [
      ["empty", "   ", "empty"],
      ["too long", "x".repeat(CHAT_MAX_LENGTH + 1), "too_long"],
    ];
    for (const [, text, reason] of cases) {
      const { a, log, rejections } = await setup();
      a.send(MESSAGE.chat, { text });
      await vi.waitFor(() => expect(rejections.a.length).toBe(1));
      await sleep(50);
      expect(rejections.a[0]).toEqual({ reason });
      expect(rejections.b).toEqual([]);
      expect(log.aMessages).toEqual([]);
      expect(log.bMessages).toEqual([]);
    }
  });

  it("rejects a duplicate message", async () => {
    const { a, log, rejections } = await setup();
    a.send(MESSAGE.chat, { text: "same" });
    await vi.waitFor(() => expect(log.aMessages.length).toBe(1));
    a.send(MESSAGE.chat, { text: "same" });
    await vi.waitFor(() => expect(rejections.a.length).toBe(1));
    expect(rejections.a[0]!.reason).toBe("duplicate");
    expect(rejections.b).toEqual([]);
    expect(log.bMessages.length).toBe(1);
  });

  it("rate limits: the burst arrives, the rest is rejected for the sender only", async () => {
    const { a, log, rejections } = await setup();
    for (let i = 0; i < CHAT_RATE_LIMIT_BURST + 3; i += 1) a.send(MESSAGE.chat, { text: `m${i}` });
    await vi.waitFor(() => expect(log.bMessages.length).toBe(CHAT_RATE_LIMIT_BURST));
    await vi.waitFor(() => expect(rejections.a.length).toBeGreaterThan(0));
    await sleep(100);
    expect(log.bMessages.map((m) => m.text)).toEqual(
      Array.from({ length: CHAT_RATE_LIMIT_BURST }, (_, i) => `m${i}`),
    );
    expect(rejections.a.every((r) => r.reason === "rate_limited")).toBe(true);
    // Replies are capped at one per second, however many messages were refused.
    expect(rejections.a.length).toBe(1);
    expect(rejections.b).toEqual([]);
  });

  it("applies slow mode with retryAfterMs", async () => {
    const { a, log, rejections } = await setup(3);
    a.send(MESSAGE.chat, { text: "first" });
    await vi.waitFor(() => expect(log.aMessages.length).toBe(1));
    a.send(MESSAGE.chat, { text: "second" });
    await vi.waitFor(() => expect(rejections.a.length).toBe(1));
    expect(rejections.a[0]!.reason).toBe("slow_mode");
    expect(rejections.a[0]!.retryAfterMs).toBeGreaterThan(2000);
    expect(rejections.a[0]!.retryAfterMs).toBeLessThanOrEqual(3000);
    expect(log.bMessages.length).toBe(1);
  });

  it("drops an invalid payload without a reply", async () => {
    const { a, log, rejections } = await setup();
    a.send(MESSAGE.chat, { text: 42 });
    a.send(MESSAGE.chat, {});
    a.send(MESSAGE.chat, "hello");
    a.send(MESSAGE.chat, { text: "x".repeat(CHAT_MAX_LENGTH * 4 + 1) });
    await sleep(150);
    expect(log.aMessages).toEqual([]);
    expect(log.bMessages).toEqual([]);
    expect(rejections.a).toEqual([]);
  });

  it("sends nothing for a client that already left", async () => {
    const { room, a, b, log } = await setup();
    const leaver = { sessionId: a.sessionId, send: vi.fn() };
    await a.leave();
    await vi.waitFor(() => expect(room.state.players.has(a.sessionId)).toBe(false));
    // The private handler, called as a stale message from the departed client would be.
    (room as unknown as { handleChat(c: unknown, p: unknown): void }).handleChat(leaver, {
      text: "ghost",
    });
    await sleep(100);
    expect(leaver.send).not.toHaveBeenCalled();
    expect(log.bMessages).toEqual([]);
    expect(b.sessionId).not.toBe(a.sessionId);
  });
});
