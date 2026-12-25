import { describe, expect, it, vi } from "vitest";
import {
  PRAYER_PAGE_SIZE,
  PRAYER_POSTS_PER_GUEST,
  PRAYER_POST_INTERVAL_SECONDS,
  PRAYER_POST_WINDOW_MS,
} from "@church/shared";
import type { FilterText } from "./moderation/textFilter";
import { createPrayerService, decodeCursor, encodeCursor } from "./prayerService";
import { createMemoryPrayerStore } from "./prayerStore";

// A tiny stand-in filter: "heck" is masked and flags.
const filterText: FilterText = (text) =>
  text.includes("heck")
    ? { text: text.replaceAll("heck", "****"), flagged: true }
    : { text, flagged: false };

const A = "guest-a";
const B = "guest-b";
const C = "guest-c";
const STEP = PRAYER_POST_INTERVAL_SECONDS * 1000 + 1;

function setup() {
  const store = createMemoryPrayerStore();
  let clock = Date.UTC(2026, 11, 18, 12, 0, 0);
  const users = { ensured: [] as string[], down: false };
  const service = createPrayerService({
    store,
    filterText,
    ensureUser: async (guestId) => {
      if (users.down) throw new Error("down");
      users.ensured.push(guestId);
    },
    now: () => clock,
  });
  return {
    store,
    users,
    service,
    advance: (ms: number) => {
      clock += ms;
    },
  };
}

type Setup = ReturnType<typeof setup>;

async function post(ctx: Setup, guestId: string, text = "Please pray for my family") {
  const result = await ctx.service.post({ guestId, text });
  if (!result.ok) throw new Error(`post refused: ${result.reason}`);
  ctx.advance(STEP);
  return result.value;
}

describe("post", () => {
  it("stores an approved request and shows it to its author as theirs", async () => {
    const ctx = setup();
    const item = await post(ctx, A);
    expect(item).toMatchObject({
      mine: true,
      status: "approved",
      prayedCount: 0,
      prayedByMe: false,
    });
    expect(ctx.store.records).toHaveLength(1);
  });

  it("stores the filtered text and holds a flagged request as pending", async () => {
    const ctx = setup();
    const item = await post(ctx, A, "what the heck");
    expect(item.text).toBe("what the ****");
    expect(item.status).toBe("pending");
    expect(ctx.store.records[0]).toMatchObject({ text: "what the ****", status: "pending" });
  });

  it("runs the filter before the store sees the text", async () => {
    const ctx = setup();
    const seen: string[] = [];
    const create = ctx.store.create.bind(ctx.store);
    ctx.store.create = async (row) => {
      seen.push(row.text);
      return create(row);
    };
    await post(ctx, A, "heck no");
    expect(seen).toEqual(["**** no"]);
  });

  it("refuses a second post inside the interval", async () => {
    const ctx = setup();
    expect((await ctx.service.post({ guestId: A, text: "first request" })).ok).toBe(true);
    const second = await ctx.service.post({ guestId: A, text: "second request" });
    expect(second).toEqual({ ok: false, reason: "too_soon" });
    ctx.advance(STEP);
    expect((await ctx.service.post({ guestId: A, text: "second request" })).ok).toBe(true);
  });

  it("refuses the post after the daily limit, counted in the store, and allows it a day later", async () => {
    const ctx = setup();
    for (let i = 0; i < PRAYER_POSTS_PER_GUEST; i++) await post(ctx, A);
    expect(await ctx.service.post({ guestId: A, text: "one more please" })).toEqual({
      ok: false,
      reason: "daily_limit",
    });
    // Another guest is not affected.
    expect((await ctx.service.post({ guestId: B, text: "my own request" })).ok).toBe(true);
    ctx.advance(PRAYER_POST_WINDOW_MS);
    expect((await ctx.service.post({ guestId: A, text: "a new day" })).ok).toBe(true);
  });

  it("counts held requests toward the daily limit", async () => {
    const ctx = setup();
    for (let i = 0; i < PRAYER_POSTS_PER_GUEST; i++) await post(ctx, A, "heck");
    const result = await ctx.service.post({ guestId: A, text: "a clean one" });
    expect(result).toEqual({ ok: false, reason: "daily_limit" });
  });

  it("two posts at the same moment let only one through", async () => {
    const ctx = setup();
    const results = await Promise.all([
      ctx.service.post({ guestId: A, text: "request one" }),
      ctx.service.post({ guestId: A, text: "request two" }),
    ]);
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(ctx.store.records).toHaveLength(1);
  });

  it("is unavailable with no database, and when the store fails", async () => {
    const ctx = setup();
    ctx.store.offline = true;
    expect(await ctx.service.post({ guestId: A, text: "no database" })).toEqual({
      ok: false,
      reason: "unavailable",
    });
    ctx.store.offline = false;
    ctx.store.failAll = true;
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await ctx.service.post({ guestId: A, text: "store broken" })).toEqual({
      ok: false,
      reason: "unavailable",
    });
    // The log line holds no request text.
    expect(JSON.stringify(spy.mock.calls)).not.toContain("store broken");
    spy.mockRestore();
  });

  it("never writes request text to the logs", async () => {
    const ctx = setup();
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    await post(ctx, A, "a secret worry");
    expect(JSON.stringify(info.mock.calls)).not.toContain("secret");
    info.mockRestore();
  });
});

describe("list", () => {
  it("shows approved requests to everyone, newest first", async () => {
    const ctx = setup();
    const first = await post(ctx, A, "the first one");
    const second = await post(ctx, B, "the second one");
    const page = await ctx.service.list({ guestId: C });
    expect(page.ok && page.value.items.map((i) => i.id)).toEqual([second.id, first.id]);
  });

  it("shows pending requests only to their author, with status, and never rejected ones", async () => {
    const ctx = setup();
    const held = await post(ctx, A, "heck");
    const rejected = await post(ctx, A, "to reject");
    ctx.store.setStatus(rejected.id, "rejected");

    const own = await ctx.service.list({ guestId: A });
    expect(own.ok && own.value.items.map((i) => i.id)).toEqual([held.id]);
    expect(own.ok && own.value.items[0]).toMatchObject({ mine: true, status: "pending" });

    const other = await ctx.service.list({ guestId: B });
    expect(other.ok && other.value.items).toEqual([]);
  });

  it("sets mine and status only on the viewer's own items, and never exposes the author id", async () => {
    const ctx = setup();
    await post(ctx, A, "from A");
    const page = await ctx.service.list({ guestId: B });
    if (!page.ok) throw new Error("list failed");
    const item = page.value.items[0]!;
    expect(item.mine).toBe(false);
    expect("status" in item).toBe(false);
    expect(JSON.stringify(item)).not.toContain(A);
  });

  it("pages with a cursor and stays stable when new items arrive between pages", async () => {
    const ctx = setup();
    const ids: string[] = [];
    for (let i = 0; i < 5; i++) ids.unshift((await post(ctx, `g${i}`, `request number ${i}`)).id);
    const first = await ctx.service.list({ guestId: B, limit: 2 });
    if (!first.ok) throw new Error("list failed");
    expect(first.value.items.map((i) => i.id)).toEqual(ids.slice(0, 2));
    expect(first.value.nextCursor).not.toBeNull();

    // A new request arrives between the pages: it must not shift or repeat anything.
    await post(ctx, "newcomer", "arrived in between");

    const second = await ctx.service.list({
      guestId: B,
      limit: 2,
      cursor: first.value.nextCursor!,
    });
    if (!second.ok) throw new Error("list failed");
    expect(second.value.items.map((i) => i.id)).toEqual(ids.slice(2, 4));
    const third = await ctx.service.list({
      guestId: B,
      limit: 2,
      cursor: second.value.nextCursor!,
    });
    if (!third.ok) throw new Error("list failed");
    expect(third.value.items.map((i) => i.id)).toEqual(ids.slice(4));
    expect(third.value.nextCursor).toBeNull();
  });

  it("pages through items created in the same millisecond without loss or repeats", async () => {
    const ctx = setup();
    const seen = new Set<string>();
    for (let i = 0; i < 5; i++) {
      await ctx.store.create({
        id: `00000000-0000-4000-8000-00000000000${i}`,
        authorGuestId: `g${i}`,
        text: "same time",
        status: "approved",
        prayedCount: 0,
        createdAt: 1_000,
      });
    }
    let cursor: string | undefined;
    for (let guard = 0; guard < 10; guard++) {
      const page = await ctx.service.list({ guestId: B, limit: 2, cursor });
      if (!page.ok) throw new Error("list failed");
      for (const item of page.value.items) {
        expect(seen.has(item.id)).toBe(false);
        seen.add(item.id);
      }
      if (!page.value.nextCursor) break;
      cursor = page.value.nextCursor;
    }
    expect(seen.size).toBe(5);
  });

  it("caps the page at the page size and refuses a bad cursor", async () => {
    const ctx = setup();
    for (let i = 0; i < PRAYER_PAGE_SIZE + 3; i++) {
      await ctx.store.create({
        id: `id-${String(i).padStart(3, "0")}`,
        authorGuestId: "x",
        text: "t",
        status: "approved",
        prayedCount: 0,
        createdAt: i,
      });
    }
    const page = await ctx.service.list({ guestId: B, limit: 999 });
    expect(page.ok && page.value.items).toHaveLength(PRAYER_PAGE_SIZE);
    expect(await ctx.service.list({ guestId: B, cursor: "not-a-cursor" })).toEqual({
      ok: false,
      reason: "bad_cursor",
    });
  });

  it("is unavailable with no database or a failing store", async () => {
    const ctx = setup();
    ctx.store.offline = true;
    expect(await ctx.service.list({ guestId: A })).toEqual({ ok: false, reason: "unavailable" });
    ctx.store.offline = false;
    ctx.store.failAll = true;
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await ctx.service.list({ guestId: A })).toEqual({ ok: false, reason: "unavailable" });
    spy.mockRestore();
  });
});

describe("cursor", () => {
  it("round-trips and rejects junk", () => {
    const cursor = { createdAt: 123, id: "abc" };
    expect(decodeCursor(encodeCursor(cursor))).toEqual(cursor);
    expect(decodeCursor("%%%")).toBeNull();
    expect(decodeCursor(Buffer.from("[1]").toString("base64url"))).toBeNull();
    expect(decodeCursor(Buffer.from('["x","y"]').toString("base64url"))).toBeNull();
  });
});

describe("pray", () => {
  it("counts once, and a second press changes nothing", async () => {
    const ctx = setup();
    const item = await post(ctx, A);
    expect(await ctx.service.pray({ guestId: B, requestId: item.id })).toEqual({
      ok: true,
      value: { prayedCount: 1, added: true },
    });
    expect(await ctx.service.pray({ guestId: B, requestId: item.id })).toEqual({
      ok: true,
      value: { prayedCount: 1, added: false },
    });
  });

  it("refuses the author's own request", async () => {
    const ctx = setup();
    const item = await post(ctx, A);
    expect(await ctx.service.pray({ guestId: A, requestId: item.id })).toEqual({
      ok: false,
      reason: "own_request",
    });
    expect(ctx.store.ackCount(item.id)).toBe(0);
  });

  it("treats pending, rejected and unknown requests as not found", async () => {
    const ctx = setup();
    const held = await post(ctx, A, "heck");
    const rejected = await post(ctx, A, "reject me");
    ctx.store.setStatus(rejected.id, "rejected");
    for (const requestId of [held.id, rejected.id, "no-such-id"]) {
      expect(await ctx.service.pray({ guestId: B, requestId })).toEqual({
        ok: false,
        reason: "not_found",
      });
    }
  });

  it("shows prayedByMe and the count in the list", async () => {
    const ctx = setup();
    const item = await post(ctx, A);
    await ctx.service.pray({ guestId: B, requestId: item.id });
    const asB = await ctx.service.list({ guestId: B });
    const asC = await ctx.service.list({ guestId: C });
    const asA = await ctx.service.list({ guestId: A });
    expect(asB.ok && asB.value.items[0]).toMatchObject({ prayedByMe: true, prayedCount: 1 });
    expect(asC.ok && asC.value.items[0]).toMatchObject({ prayedByMe: false, prayedCount: 1 });
    expect(asA.ok && asA.value.items[0]).toMatchObject({ mine: true, prayedCount: 1 });
  });

  it("50 guests praying at once give a count of 50 and exactly 50 acks", async () => {
    const ctx = setup();
    const item = await post(ctx, A);
    const results = await Promise.all(
      Array.from({ length: 50 }, (_, i) =>
        ctx.service.pray({ guestId: `pray-${i}`, requestId: item.id }),
      ),
    );
    expect(results.every((r) => r.ok && r.value.added)).toBe(true);
    expect(ctx.store.ackCount(item.id)).toBe(50);
    expect(ctx.store.records[0]!.prayedCount).toBe(50);
  });

  it("one guest pressing 20 times at once gives 1", async () => {
    const ctx = setup();
    const item = await post(ctx, A);
    const results = await Promise.all(
      Array.from({ length: 20 }, () => ctx.service.pray({ guestId: B, requestId: item.id })),
    );
    expect(results.filter((r) => r.ok && r.value.added)).toHaveLength(1);
    expect(ctx.store.ackCount(item.id)).toBe(1);
    expect(ctx.store.records[0]!.prayedCount).toBe(1);
  });

  it("limits a guest to a short burst of presses", async () => {
    const ctx = setup();
    const ids: string[] = [];
    for (let i = 0; i < 8; i++) ids.push((await post(ctx, `author-${i}`, `request ${i} here`)).id);
    const results = await Promise.all(
      ids.map((id) => ctx.service.pray({ guestId: B, requestId: id })),
    );
    expect(results.some((r) => !r.ok && r.reason === "too_fast")).toBe(true);
  });

  it("is unavailable with no database or a failing store", async () => {
    const ctx = setup();
    const item = await post(ctx, A);
    ctx.store.offline = true;
    expect(await ctx.service.pray({ guestId: B, requestId: item.id })).toEqual({
      ok: false,
      reason: "unavailable",
    });
    ctx.store.offline = false;
    ctx.store.failAll = true;
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await ctx.service.pray({ guestId: B, requestId: item.id })).toEqual({
      ok: false,
      reason: "unavailable",
    });
    spy.mockRestore();
  });
});

describe("delete", () => {
  it("lets the author delete, removing the request and its acks", async () => {
    const ctx = setup();
    const item = await post(ctx, A);
    await ctx.service.pray({ guestId: B, requestId: item.id });
    expect(await ctx.service.delete({ guestId: A, requestId: item.id })).toEqual({
      ok: true,
      value: true,
    });
    expect(ctx.store.records).toHaveLength(0);
    expect(ctx.store.ackCount(item.id)).toBe(0);
    const asB = await ctx.service.list({ guestId: B });
    expect(asB.ok && asB.value.items).toEqual([]);
  });

  it("answers not found for another guest, and leaves the request alone", async () => {
    const ctx = setup();
    const item = await post(ctx, A);
    expect(await ctx.service.delete({ guestId: B, requestId: item.id })).toEqual({
      ok: false,
      reason: "not_found",
    });
    expect(ctx.store.records).toHaveLength(1);
  });

  it("answers not found for an unknown id and for a second delete", async () => {
    const ctx = setup();
    const item = await post(ctx, A);
    expect((await ctx.service.delete({ guestId: A, requestId: "nope" })).ok).toBe(false);
    expect((await ctx.service.delete({ guestId: A, requestId: item.id })).ok).toBe(true);
    expect(await ctx.service.delete({ guestId: A, requestId: item.id })).toEqual({
      ok: false,
      reason: "not_found",
    });
  });

  it("lets the author delete their own held request", async () => {
    const ctx = setup();
    const held = await post(ctx, A, "heck");
    expect((await ctx.service.delete({ guestId: A, requestId: held.id })).ok).toBe(true);
  });
});

describe("users", () => {
  it("makes a user row before posting and before praying", async () => {
    const ctx = setup();
    const item = await post(ctx, A);
    expect(ctx.users.ensured).toEqual([A]);
    await ctx.service.pray({ guestId: B, requestId: item.id });
    expect(ctx.users.ensured).toEqual([A, B]);
  });

  it("is unavailable, and stores nothing, when the row cannot be made", async () => {
    const ctx = setup();
    const item = await post(ctx, A);
    ctx.users.down = true;
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await ctx.service.post({ guestId: B, text: "hello" })).toEqual({
      ok: false,
      reason: "unavailable",
    });
    expect(await ctx.service.pray({ guestId: B, requestId: item.id })).toEqual({
      ok: false,
      reason: "unavailable",
    });
    expect(ctx.store.records).toHaveLength(1);
    expect(ctx.store.ackCount(item.id)).toBe(0);
  });
});
