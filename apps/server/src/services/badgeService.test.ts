import { describe, expect, it } from "vitest";
import { utcDayNumber } from "@church/shared";
import { createBadgeService } from "./badgeService";
import { createMemoryProgressStore } from "./progressStore";

const DAY = 86_400_000;
const START = Date.parse("2026-12-25T12:00:00Z");

function setup() {
  const store = createMemoryProgressStore();
  let at = START;
  const service = createBadgeService({ store, now: () => at });
  /** Visits on `days` consecutive days, starting from the clock's day. */
  async function visitDaily(days: number) {
    for (let i = 0; i < days; i += 1) {
      if (i > 0) at += DAY;
      await service.recordVisit("u");
    }
  }
  return {
    store,
    service,
    visitDaily,
    pass: (days: number) => (at += days * DAY),
    badgeIds: async () => (await service.read("u"))!.badges.map((badge) => badge.id),
  };
}

describe("badge service", () => {
  it("grants rewards after awarding a badge, and not when there is none", async () => {
    const store = createMemoryProgressStore();
    const granted: string[] = [];
    const service = createBadgeService({
      store,
      now: () => START,
      grant: async (userId) => granted.push(userId),
    });
    await service.recordVisit("u");
    expect(granted).toEqual([]);
    store.setCandleCount("u", 10);
    await service.evaluate("u");
    expect(granted).toEqual(["u"]);
  });

  it("keeps one visit a day", async () => {
    const { store, service } = setup();
    await service.recordVisit("u");
    await service.recordVisit("u");
    expect(await store.visitDays("u")).toEqual([utcDayNumber(START)]);
    expect((await service.read("u"))!.streak).toBe(1);
  });

  it("counts seven days as 7 and starts again after a gap", async () => {
    const { service, visitDaily, pass } = setup();
    await visitDaily(7);
    expect((await service.read("u"))!.streak).toBe(7);
    pass(2);
    await service.recordVisit("u");
    expect((await service.read("u"))!.streak).toBe(1);
  });

  it("gives the streak badge on the seventh day, not the sixth", async () => {
    const { visitDaily, pass, badgeIds } = setup();
    await visitDaily(6);
    expect(await badgeIds()).toEqual([]);
    pass(1);
    await visitDaily(1);
    expect(await badgeIds()).toEqual(["streak-7"]);
  });

  it("gives the candle badge at the tenth candle, not the ninth", async () => {
    const { store, service, badgeIds } = setup();
    store.setCandleCount("u", 9);
    await service.evaluate("u");
    expect(await badgeIds()).toEqual([]);
    store.setCandleCount("u", 10);
    await service.evaluate("u");
    expect(await badgeIds()).toEqual(["candles-10"]);
  });

  it("awards once, keeping the first date, however often it runs", async () => {
    const { store, service, pass } = setup();
    store.setCandleCount("u", 12);
    await service.evaluate("u");
    pass(3);
    await Promise.all([service.evaluate("u"), service.evaluate("u")]);
    expect((await service.read("u"))!.badges).toEqual([
      { id: "candles-10", earnedAt: new Date(START).toISOString() },
    ]);
  });

  it("keeps an earned badge after the streak breaks", async () => {
    const { service, visitDaily, pass, badgeIds } = setup();
    await visitDaily(7);
    pass(5);
    await service.recordVisit("u");
    expect((await service.read("u"))!.streak).toBe(1);
    expect(await badgeIds()).toEqual(["streak-7"]);
  });

  it("does nothing and reads null without a database", async () => {
    const { store, service } = setup();
    store.offline = true;
    await service.recordVisit("u");
    await service.evaluate("u");
    expect(await service.read("u")).toBeNull();
    store.offline = false;
    expect(await store.visitDays("u")).toEqual([]);
  });

  it("rejects when the store fails, for the caller to log", async () => {
    const { store, service } = setup();
    store.failAll = true;
    await expect(service.recordVisit("u")).rejects.toThrow();
    await expect(service.evaluate("u")).rejects.toThrow();
    await expect(service.read("u")).rejects.toThrow();
  });
});
