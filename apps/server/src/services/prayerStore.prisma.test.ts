import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeTestDb, openTestDb, testDbEnabled, type TestDbScope } from "./testDb";
import type { StoredPrayerRequest } from "./prayerStore";

// Runs only when TEST_DATABASE_URL is set (always in CI). It needs the migrations applied.
describe.skipIf(!testDbEnabled)("Prisma prayer store", () => {
  let scope: TestDbScope;

  beforeAll(async () => {
    scope = await openTestDb();
    await scope.users(
      ...["create", "list-viewer", "list-other", "cursor-author", "count", "ack", "ack-guest"],
      ...["ack-guest-2", "race", "race-single", "race-same", "del", "del-guest"],
      ...Array.from({ length: 50 }, (_, i) => `race-${i}`),
    );
  });

  afterAll(async () => {
    await scope?.cleanup();
    await closeTestDb();
  });

  const NOW = Date.UTC(2026, 11, 18, 12, 0, 0);

  function request(author: string, over: Partial<StoredPrayerRequest> = {}): StoredPrayerRequest {
    return {
      id: crypto.randomUUID(),
      authorGuestId: scope.id(author),
      text: "Please pray",
      status: "approved",
      prayedCount: 0,
      createdAt: NOW,
      ...over,
    };
  }

  async function store() {
    const { createPrismaPrayerStore } = await import("./prayerStore");
    return createPrismaPrayerStore();
  }

  it("creates and gets a request, with the time stored to the millisecond", async () => {
    const s = await store();
    expect(s.available()).toBe(true);
    const row = request("create", { createdAt: NOW + 123 });
    await s.create(row);
    expect(await s.get(row.id)).toEqual(row);
    expect(await s.get(crypto.randomUUID())).toBeNull();
  });

  it("lists newest first and shows approved plus the viewer's own pending, never rejected", async () => {
    const s = await store();
    const viewer = scope.id("list-viewer");
    const other = "list-other";
    const mineApproved = request("list-viewer", { createdAt: NOW + 10 });
    const mineHeld = request("list-viewer", { createdAt: NOW + 20, status: "pending" });
    const mineRejected = request("list-viewer", { createdAt: NOW + 30, status: "rejected" });
    const otherApproved = request(other, { createdAt: NOW + 40 });
    const otherHeld = request(other, { createdAt: NOW + 50, status: "pending" });
    for (const row of [mineApproved, mineHeld, mineRejected, otherApproved, otherHeld]) {
      await s.create(row);
    }
    const ids = new Set(
      [mineApproved, mineHeld, mineRejected, otherApproved, otherHeld].map((r) => r.id),
    );
    const rows = (await s.list({ viewerGuestId: viewer, limit: 500 })).filter((e) =>
      ids.has(e.request.id),
    );
    expect(rows.map((e) => e.request.id)).toEqual([otherApproved.id, mineHeld.id, mineApproved.id]);
  });

  it("pages with a cursor, including requests made in the same millisecond", async () => {
    const s = await store();
    const viewer = scope.id("cursor-viewer");
    const author = "cursor-author";
    // Far in the future, so these sit at the top of the list whatever else is in the table.
    const base = Date.UTC(2099, 0, 1);
    const rows: StoredPrayerRequest[] = [];
    for (let i = 0; i < 5; i++) {
      rows.push(request(author, { createdAt: base + Math.floor(i / 2) }));
    }
    for (const row of rows) await s.create(row);
    const expected = [...rows]
      .sort((a, b) => b.createdAt - a.createdAt || (a.id < b.id ? 1 : -1))
      .map((r) => r.id);

    // Other rows (from other tests) sort after these, so the first pages hold only ours.
    const seen: string[] = [];
    let after: { createdAt: number; id: string } | undefined;
    while (seen.length < expected.length) {
      const page = await s.list({ viewerGuestId: viewer, after, limit: 2 });
      expect(page.length).toBeGreaterThan(0);
      for (const entry of page) {
        if (seen.length < expected.length) seen.push(entry.request.id);
      }
      const last = page[page.length - 1]!.request;
      after = { createdAt: last.createdAt, id: last.id };
    }
    expect(seen).toEqual(expected);
  });

  it("counts a guest's requests since a time, whatever their status", async () => {
    const s = await store();
    const guest = "count";
    await s.create(request(guest, { createdAt: NOW - 100_000 }));
    await s.create(request(guest, { createdAt: NOW - 10, status: "pending" }));
    await s.create(request(guest, { createdAt: NOW, status: "rejected" }));
    expect(await s.countSince(scope.id(guest), NOW - 1000)).toBe(2);
    expect(await s.countSince(scope.id(guest), NOW - 1_000_000)).toBe(3);
    expect(await s.countSince(scope.id("nobody"), 0)).toBe(0);
  });

  it("adds an ack once, increments the counter, and the primary key refuses a second", async () => {
    const s = await store();
    const row = request("ack");
    await s.create(row);
    const guest = scope.id("ack-guest");
    expect(await s.addAck(row.id, guest)).toEqual({ added: true, prayedCount: 1 });
    expect(await s.addAck(row.id, guest)).toEqual({ added: false, prayedCount: 1 });
    expect(await s.addAck(row.id, scope.id("ack-guest-2"))).toEqual({
      added: true,
      prayedCount: 2,
    });

    const acks = await scope.db.prayerAck.count({ where: { requestId: row.id } });
    expect(acks).toBe(2);
    expect((await s.get(row.id))!.prayedCount).toBe(2);

    // prayedByMe in the list
    const mine = (await s.list({ viewerGuestId: guest, limit: 500 })).find(
      (e) => e.request.id === row.id,
    );
    expect(mine?.prayedByMe).toBe(true);
    const other = (await s.list({ viewerGuestId: scope.id("ack-nobody"), limit: 500 })).find(
      (e) => e.request.id === row.id,
    );
    expect(other?.prayedByMe).toBe(false);
  });

  it("returns null for an ack on a request that is not there", async () => {
    const s = await store();
    expect(await s.addAck(crypto.randomUUID(), scope.id("ghost"))).toBeNull();
  });

  it("keeps the counter equal to the acks when 50 guests pray at once, and when one guest presses 20 times", async () => {
    const s = await store();
    const row = request("race");
    await s.create(row);
    const results = await Promise.all(
      Array.from({ length: 50 }, (_, i) => s.addAck(row.id, scope.id(`race-${i}`))),
    );
    expect(results.every((r) => r?.added === true)).toBe(true);
    expect(await scope.db.prayerAck.count({ where: { requestId: row.id } })).toBe(50);
    expect((await s.get(row.id))!.prayedCount).toBe(50);

    const single = request("race-single");
    await s.create(single);
    const same = await Promise.all(
      Array.from({ length: 20 }, () => s.addAck(single.id, scope.id("race-same"))),
    );
    expect(same.filter((r) => r?.added).length).toBe(1);
    expect(await scope.db.prayerAck.count({ where: { requestId: single.id } })).toBe(1);
    expect((await s.get(single.id))!.prayedCount).toBe(1);
  });

  it("deletes only for the author, and the cascade removes the acks", async () => {
    const s = await store();
    const row = request("del");
    await s.create(row);
    await s.addAck(row.id, scope.id("del-guest"));

    expect(await s.delete(row.id, scope.id("someone-else"))).toBe(false);
    expect(await s.get(row.id)).not.toBeNull();

    expect(await s.delete(row.id, row.authorGuestId)).toBe(true);
    expect(await s.get(row.id)).toBeNull();
    expect(await scope.db.prayerAck.count({ where: { requestId: row.id } })).toBe(0);
    expect(await s.delete(row.id, row.authorGuestId)).toBe(false);
  });
});
