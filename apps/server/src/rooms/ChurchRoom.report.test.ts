import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { Server } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { ColyseusTestServer } from "@colyseus/testing";
import { MESSAGE, ROOM_NAME, type ChatMessage, type ReportResult } from "@church/shared";
import { config } from "../config";
import { issueGuestToken } from "../services/guestToken";
import { createChatGuard } from "../services/moderation/chatGuard";
import { createTextFilter } from "../services/moderation/textFilter";
import { createReportService } from "../services/reportService";
import { createMemoryReportStore } from "../services/reportStore";
import { ChurchRoom } from "./ChurchRoom";

// Own port: the other room tests use 2570 to 2573.
const TEST_PORT = 2574;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Join options for one guest, plus its guest id. Reuse the result to join as the same guest. */
function guest(name: string) {
  const { token, guestId } = issueGuestToken(config.GUEST_TOKEN_SECRET);
  return { options: { token, name }, guestId };
}

describe("ChurchRoom report", () => {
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

  type TestClient = Awaited<ReturnType<ColyseusTestServer["connectTo"]>>;

  /** Ann (reporter), Bob (target), Cy, all listening, with an in-memory report store. */
  async function setup() {
    const room = await colyseus.createRoom<ChurchRoom>(ROOM_NAME);
    room.filterText = createTextFilter({ words: ["blorp"], substrings: [] });
    room.chatGuard = createChatGuard({ slowModeSeconds: () => 0 });
    const store = createMemoryReportStore();
    room.reportService = createReportService({ store, ensureUser: async () => {} });
    const ids = { ann: guest("Ann"), bob: guest("Bob"), cy: guest("Cy") };
    const a = await colyseus.connectTo(room, ids.ann.options);
    const b = await colyseus.connectTo(room, ids.bob.options);
    const c = await colyseus.connectTo(room, ids.cy.options);
    const results: ReportResult[] = [];
    a.onMessage(MESSAGE.reportResult, (m: ReportResult) => results.push(m));
    const chat: ChatMessage[] = [];
    a.onMessage(MESSAGE.chatMessage, (m: ChatMessage) => chat.push(m));
    return { room, store, ids, a, b, c, results, chat };
  }

  async function report(
    from: Pick<TestClient, "send">,
    results: ReportResult[],
    payload: unknown,
  ): Promise<ReportResult> {
    const before = results.length;
    from.send(MESSAGE.report, payload);
    await vi.waitFor(() => expect(results.length).toBe(before + 1));
    return results[before]!;
  }

  it("stores one open report with guest ids, the name, the reason and the filtered excerpt", async () => {
    const { store, ids, a, b, c, results, chat } = await setup();
    b.send(MESSAGE.chat, { text: "you blorp" });
    c.send(MESSAGE.chat, { text: "hello" });
    await vi.waitFor(() => expect(chat.length).toBe(2));

    const result = await report(a, results, { targetId: b.sessionId, reason: "harassment" });
    expect(result).toEqual({ ok: true });
    expect(store.records).toHaveLength(1);
    const record = store.records[0]!;
    expect(record.reporterGuestId).toBe(ids.ann.guestId);
    expect(record.targetGuestId).toBe(ids.bob.guestId);
    expect(record.reporterGuestId).not.toBe(a.sessionId);
    expect(record.targetName).toBe("Bob");
    expect(record.reason).toBe("harassment");
    expect(record.hall).toBe(1);
    expect(record.roomId).toBeTruthy();
    expect(record.chatExcerpt.map((e) => [e.name, e.text, e.isTarget])).toEqual([
      ["Bob", "you *****", true],
      ["Cy", "hello", false],
    ]);
    // The raw text is nowhere in the record.
    expect(JSON.stringify(record)).not.toContain("blorp");
  });

  it("still flags a target who rejoined with a new session id", async () => {
    const { room, store, ids, a, b, results, chat } = await setup();
    b.send(MESSAGE.chat, { text: "first" });
    await vi.waitFor(() => expect(chat.length).toBe(1));
    await b.leave();
    const b2 = await colyseus.connectTo(room, ids.bob.options);
    expect(b2.sessionId).not.toBe(b.sessionId);
    b2.send(MESSAGE.chat, { text: "second" });
    await vi.waitFor(() => expect(chat.length).toBe(2));

    expect((await report(a, results, { targetId: b2.sessionId, reason: "spam" })).ok).toBe(true);
    expect(store.records[0]?.chatExcerpt.map((e) => [e.text, e.isTarget])).toEqual([
      ["first", true],
      ["second", true],
    ]);
  });

  it("answers duplicate for the same target again, and writes nothing", async () => {
    const { store, a, b, results } = await setup();
    expect((await report(a, results, { targetId: b.sessionId, reason: "spam" })).ok).toBe(true);
    expect(await report(a, results, { targetId: b.sessionId, reason: "other" })).toEqual({
      ok: false,
      reason: "duplicate",
    });
    expect(store.records).toHaveLength(1);
  });

  it("rate limits the fourth report in a row on different targets", async () => {
    const { room, store, a, results } = await setup();
    const targets: { sessionId: string }[] = [];
    for (const name of ["D1", "D2", "D3", "D4"]) {
      targets.push(await colyseus.connectTo(room, guest(name).options));
    }
    for (const target of targets.slice(0, 3)) {
      expect((await report(a, results, { targetId: target.sessionId, reason: "spam" })).ok).toBe(
        true,
      );
    }
    expect(await report(a, results, { targetId: targets[3]!.sessionId, reason: "spam" })).toEqual({
      ok: false,
      reason: "rate_limited",
    });
    expect(store.records).toHaveLength(3);
  });

  it("answers not_found for an unknown id", async () => {
    const { store, a, results } = await setup();
    expect(await report(a, results, { targetId: "nobody", reason: "spam" })).toEqual({
      ok: false,
      reason: "not_found",
    });
    expect(store.records).toHaveLength(0);
  });

  it("answers self for yourself, also from a second tab of the same guest", async () => {
    const { room, store, ids, a, results } = await setup();
    const tab2 = await colyseus.connectTo(room, ids.ann.options);
    expect(await report(a, results, { targetId: a.sessionId, reason: "spam" })).toEqual({
      ok: false,
      reason: "self",
    });
    expect(await report(a, results, { targetId: tab2.sessionId, reason: "spam" })).toEqual({
      ok: false,
      reason: "self",
    });
    expect(store.records).toHaveLength(0);
  });

  it("drops an invalid payload without a reply or a record", async () => {
    const { store, a, b, results } = await setup();
    for (const payload of [
      { targetId: b.sessionId, reason: "rude" },
      { targetId: b.sessionId },
      { reason: "spam" },
      "spam",
      null,
    ]) {
      a.send(MESSAGE.report, payload);
    }
    await sleep(150);
    expect(results).toEqual([]);
    expect(store.records).toHaveLength(0);
  });

  it("answers unavailable with no database, and when a write fails", async () => {
    const { store, a, b, results } = await setup();
    store.offline = true;
    expect(await report(a, results, { targetId: b.sessionId, reason: "spam" })).toEqual({
      ok: false,
      reason: "unavailable",
    });
    store.offline = false;
    store.failWrites = true;
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await report(a, results, { targetId: b.sessionId, reason: "spam" })).toEqual({
      ok: false,
      reason: "unavailable",
    });
    error.mockRestore();
    expect(store.records).toHaveLength(0);
  });
});
