import { afterEach, describe, expect, it, vi } from "vitest";
import { createVerseService, VERSE_LIST_REFRESH_MS } from "./verseService";
import { createMemoryVerseStore } from "./verseStore";

const DAY = 86_400_000;
const START = Date.UTC(2026, 11, 18, 0, 0, 0);

const list = (n: number, tag = "T") =>
  Array.from({ length: n }, (_, i) => ({ reference: `${tag} ${i}:1`, text: `${tag} text ${i}` }));

function setup(counts: Record<string, number> = { en: 3 }) {
  const store = createMemoryVerseStore();
  for (const [language, n] of Object.entries(counts)) store.set(language, list(n, language));
  let clock = START;
  const service = createVerseService({ store, now: () => clock });
  return {
    store,
    service,
    set: (ms: number) => {
      clock = ms;
    },
    advance: (ms: number) => {
      clock += ms;
    },
  };
}

afterEach(() => vi.restoreAllMocks());

describe("today's verse", () => {
  it("is the same all day and the next one the next UTC day", async () => {
    const ctx = setup({ en: 5 });
    const a = await ctx.service.today("en");
    ctx.set(START + DAY - 1);
    const sameDay = await ctx.service.today("en");
    ctx.set(START + DAY);
    const next = await ctx.service.today("en");
    expect(a.ok && sameDay.ok && next.ok).toBe(true);
    if (!a.ok || !sameDay.ok || !next.ok) return;
    expect(sameDay.value).toEqual(a.value);
    expect(a.value.date).toBe("2026-12-18");
    expect(next.value.date).toBe("2026-12-19");
    expect(next.value.reference).not.toBe(a.value.reference);
    const step = (n: number) => `en ${(n + 1) % 5}:1`;
    const first = Number(a.value.reference.split(" ")[1]!.split(":")[0]);
    expect(next.value.reference).toBe(step(first));
  });

  it("wraps at the end of the list", async () => {
    const ctx = setup({ en: 3 });
    const seen: string[] = [];
    for (let i = 0; i < 4; i += 1) {
      ctx.set(START + i * DAY);
      const r = await ctx.service.today("en");
      if (r.ok) seen.push(r.value.reference);
    }
    expect(seen[3]).toBe(seen[0]);
    expect(new Set(seen.slice(0, 3)).size).toBe(3);
  });

  it("works with one verse", async () => {
    const ctx = setup({ en: 1 });
    for (let i = 0; i < 3; i += 1) {
      ctx.set(START + i * DAY);
      const r = await ctx.service.today("en");
      expect(r.ok && r.value.reference).toBe("en 0:1");
    }
  });

  it("defaults to the default language", async () => {
    const ctx = setup({ en: 2 });
    const r = await ctx.service.today();
    expect(r.ok && r.value.language).toBe("en");
  });
});

describe("language fallback", () => {
  it("uses the default language when the asked one has no rows", async () => {
    const ctx = setup({ en: 2 });
    const r = await ctx.service.today("vi");
    expect(r.ok && r.value.language).toBe("en");
  });

  it("uses the asked language when it has rows", async () => {
    const ctx = setup({ en: 2, vi: 4 });
    const r = await ctx.service.today("vi");
    expect(r.ok && r.value.language).toBe("vi");
  });

  it("is not_found when even the default is empty", async () => {
    const ctx = setup({});
    expect(await ctx.service.today("vi")).toEqual({ ok: false, reason: "not_found" });
    expect(await ctx.service.today("en")).toEqual({ ok: false, reason: "not_found" });
  });
});

describe("cache", () => {
  it("reads the database once for repeated calls the same day", async () => {
    const ctx = setup({ en: 3 });
    await ctx.service.today("en");
    await ctx.service.today("en");
    ctx.advance(60_000);
    await ctx.service.today("en");
    expect(ctx.store.reads).toBe(1);
  });

  it("shares one read between simultaneous calls", async () => {
    const ctx = setup({ en: 3 });
    await Promise.all([ctx.service.today("en"), ctx.service.today("en"), ctx.service.today("en")]);
    expect(ctx.store.reads).toBe(1);
  });

  it("picks up a new row after the refresh time", async () => {
    const ctx = setup({ en: 1 });
    await ctx.service.today("en");
    ctx.store.set("en", list(2, "new"));
    ctx.advance(VERSE_LIST_REFRESH_MS - 1);
    const before = await ctx.service.today("en");
    expect(before.ok && before.value.reference).toBe("en 0:1");
    ctx.advance(1);
    const after = await ctx.service.today("en");
    expect(after.ok && after.value.reference.startsWith("new")).toBe(true);
    expect(ctx.store.reads).toBe(2);
  });
});

describe("failures", () => {
  it("is unavailable with no database and nothing cached", async () => {
    const ctx = setup({ en: 3 });
    ctx.store.offline = true;
    expect(await ctx.service.today("en")).toEqual({ ok: false, reason: "unavailable" });
  });

  it("is unavailable when the first load fails", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const ctx = setup({ en: 3 });
    ctx.store.failAll = true;
    expect(await ctx.service.today("en")).toEqual({ ok: false, reason: "unavailable" });
  });

  it("keeps serving the last good copy when a refresh fails", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const ctx = setup({ en: 3 });
    const first = await ctx.service.today("en");
    ctx.store.failAll = true;
    ctx.advance(VERSE_LIST_REFRESH_MS + 1);
    const again = await ctx.service.today("en");
    expect(again).toEqual(first);
    // Not retried on every call.
    const reads = ctx.store.reads;
    await ctx.service.today("en");
    expect(ctx.store.reads).toBe(reads);
    // Recovers later.
    ctx.store.failAll = false;
    ctx.advance(VERSE_LIST_REFRESH_MS);
    await ctx.service.today("en");
    expect(ctx.store.reads).toBe(reads + 1);
  });

  it("logs a code and a language, never verse text", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const ctx = setup({ en: 3 });
    await ctx.service.today("en");
    ctx.store.failAll = true;
    ctx.advance(VERSE_LIST_REFRESH_MS + 1);
    await ctx.service.today("en");
    expect(warn).toHaveBeenCalledTimes(1);
    const line = String(warn.mock.calls[0]![0]);
    expect(line).toContain("en");
    expect(line).not.toContain("text");
  });
});
