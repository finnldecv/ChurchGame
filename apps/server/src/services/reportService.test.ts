import { describe, expect, it, vi } from "vitest";
import { createChatHistory } from "./chatHistory";
import { createReportService, type ReportRequest } from "./reportService";
import { createMemoryReportStore } from "./reportStore";

const T0 = 1_000_000_000;

function setup() {
  const store = createMemoryReportStore();
  let now = T0;
  const users = { ensured: [] as string[], down: false };
  const service = createReportService({
    store,
    ensureUser: async (guestId) => {
      if (users.down) throw new Error("down");
      users.ensured.push(guestId);
    },
    now: () => now,
  });
  const history = createChatHistory(50);
  const advance = (ms: number) => {
    now += ms;
  };
  const base = (over: Partial<ReportRequest> = {}): ReportRequest => ({
    reporter: { guestId: "g-ann", sessionId: "s-ann" },
    target: { guestId: "g-bob", userKey: "k-bob", name: "Bob" },
    reason: "harassment",
    roomId: "room1",
    hall: 1,
    history,
    ...over,
  });
  return { store, users, service, history, advance, base, now: () => now };
}

describe("reportService", () => {
  it("writes one open record with guest ids, name and reason", async () => {
    const { store, service, base } = setup();
    expect(await service.report(base())).toEqual({ ok: true });
    expect(store.records).toEqual([
      {
        reporterGuestId: "g-ann",
        targetGuestId: "g-bob",
        targetName: "Bob",
        reason: "harassment",
        chatExcerpt: [],
        roomId: "room1",
        hall: 1,
      },
    ]);
  });

  it("builds the excerpt oldest first, any sender, flagging the target by key", async () => {
    const { store, service, history, base, now } = setup();
    history.add({ senderId: "s1", senderKey: "k-bob", name: "Bob", text: "one", at: now() - 3000 });
    history.add({ senderId: "s2", senderKey: "k-cy", name: "Cy", text: "two", at: now() - 2000 });
    // Same guest, new session id: still the target.
    history.add({
      senderId: "s9",
      senderKey: "k-bob",
      name: "Bob",
      text: "three",
      at: now() - 1000,
    });
    await service.report(base());
    expect(store.records[0]?.chatExcerpt).toEqual([
      { name: "Bob", text: "one", at: T0 - 3000, isTarget: true },
      { name: "Cy", text: "two", at: T0 - 2000, isTarget: false },
      { name: "Bob", text: "three", at: T0 - 1000, isTarget: true },
    ]);
  });

  it("keeps at most 10 messages, and none older than 5 minutes", async () => {
    const { store, service, history, base, now } = setup();
    history.add({ senderId: "s", senderKey: "k", name: "Old", text: "old", at: now() - 301_000 });
    for (let i = 0; i < 12; i++) {
      history.add({ senderId: "s", senderKey: "k", name: "N", text: `m${i}`, at: now() - 100 + i });
    }
    await service.report(base());
    const excerpt = store.records[0]!.chatExcerpt;
    expect(excerpt).toHaveLength(10);
    expect(excerpt[0]?.text).toBe("m2");
    expect(excerpt[9]?.text).toBe("m11");
    expect(excerpt.some((e) => e.text === "old")).toBe(false);
  });

  it("answers not_found, self and unavailable without writing", async () => {
    const { store, service, base } = setup();
    expect(await service.report(base({ target: null }))).toEqual({
      ok: false,
      reason: "not_found",
    });
    // A second tab of the same guest is still yourself.
    expect(
      await service.report(base({ target: { guestId: "g-ann", userKey: "k-ann", name: "Ann" } })),
    ).toEqual({ ok: false, reason: "self" });
    store.offline = true;
    expect(await service.report(base())).toEqual({ ok: false, reason: "unavailable" });
    expect(store.records).toHaveLength(0);
  });

  it("refuses the same target again within 10 minutes, then allows it", async () => {
    const { store, service, advance, base } = setup();
    expect((await service.report(base())).ok).toBe(true);
    expect(await service.report(base())).toEqual({ ok: false, reason: "duplicate" });
    advance(599_000);
    expect(await service.report(base())).toEqual({ ok: false, reason: "duplicate" });
    advance(2000);
    expect((await service.report(base())).ok).toBe(true);
    expect(store.records).toHaveLength(2);
  });

  it("allows 3 reports per 10 minutes per reporter, whatever the target", async () => {
    const { store, service, advance, base } = setup();
    for (const id of ["b", "c", "d"]) {
      const r = await service.report(
        base({ target: { guestId: `g-${id}`, userKey: id, name: id } }),
      );
      expect(r.ok).toBe(true);
    }
    expect(
      await service.report(base({ target: { guestId: "g-e", userKey: "e", name: "e" } })),
    ).toEqual({ ok: false, reason: "rate_limited" });
    // Another reporter is not affected.
    expect(
      (await service.report(base({ reporter: { guestId: "g-other", sessionId: "s-o" } }))).ok,
    ).toBe(true);
    advance(601_000);
    expect(
      (await service.report(base({ target: { guestId: "g-e", userKey: "e", name: "e" } }))).ok,
    ).toBe(true);
    expect(store.records).toHaveLength(5);
  });

  it("does not let two reports sent together both pass", async () => {
    const { store, service, base } = setup();
    const results = await Promise.all([service.report(base()), service.report(base())]);
    expect(results.map((r) => r.ok).sort()).toEqual([false, true]);
    expect(store.records).toHaveLength(1);
  });

  it("answers unavailable on a store failure, logs no text, and does not count it", async () => {
    const { store, service, base } = setup();
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    store.failWrites = true;
    expect(await service.report(base())).toEqual({ ok: false, reason: "unavailable" });
    expect(error.mock.calls.flat().join(" ")).toContain("s-ann");
    expect(error.mock.calls.flat().join(" ")).not.toContain("Bob");
    error.mockRestore();
    // The failed attempt neither blocks a retry as a duplicate nor uses up the quota.
    store.failWrites = false;
    expect((await service.report(base())).ok).toBe(true);
    expect(store.records).toHaveLength(1);
  });
});

describe("users", () => {
  it("makes a user row for the reporter and the target before writing", async () => {
    const { users, service, base } = setup();
    expect(await service.report(base())).toEqual({ ok: true });
    expect(users.ensured).toEqual(["g-ann", base().target!.guestId]);
  });

  it("is unavailable, writes nothing and does not count, when the rows cannot be made", async () => {
    const { store, users, service, base } = setup();
    users.down = true;
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    expect(await service.report(base())).toEqual({ ok: false, reason: "unavailable" });
    expect(store.records).toHaveLength(0);
    users.down = false;
    expect(await service.report(base())).toEqual({ ok: true });
    error.mockRestore();
  });
});
