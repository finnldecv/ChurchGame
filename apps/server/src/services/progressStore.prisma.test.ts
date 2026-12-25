import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeTestDb, openTestDb, testDbEnabled, type TestDbScope } from "./testDb";

// Runs only when TEST_DATABASE_URL is set (always in CI). It needs the migrations applied.
describe.skipIf(!testDbEnabled)("Prisma progress store", () => {
  let scope: TestDbScope;

  beforeAll(async () => {
    scope = await openTestDb();
  });

  afterAll(async () => {
    await scope?.cleanup();
    await closeTestDb();
  });

  async function store() {
    const { createPrismaProgressStore } = await import("./progressStore");
    return createPrismaProgressStore();
  }

  // 2026-12-31 and 2027-01-01 as UTC day numbers.
  const NEW_YEAR = [20818, 20819];

  it("makes the user row and keeps one visit a day, however many save at once", async () => {
    const s = await store();
    const id = scope.id("visit");
    await Promise.all(Array.from({ length: 5 }, () => s.addVisit(id, NEW_YEAR[0]!)));
    await s.addVisit(id, NEW_YEAR[1]!);
    expect((await s.visitDays(id)).sort()).toEqual(NEW_YEAR);
    const rows = await scope.db.visit.findMany({ where: { userId: id }, orderBy: { date: "asc" } });
    expect(rows.map((row) => row.date.toISOString().slice(0, 10))).toEqual([
      "2026-12-31",
      "2027-01-01",
    ]);
  });

  it("counts every candle of a user, expired ones included", async () => {
    const s = await store();
    await scope.users("candles");
    const id = scope.id("candles");
    const past = new Date(0);
    await scope.db.candle.createMany({
      data: [1, 2].map(() => ({
        ownerGuestId: id,
        ownerName: "Ann",
        slotId: "slot",
        litAt: past,
        expiresAt: past,
      })),
    });
    expect(await s.candleCount(id)).toBe(2);
  });

  it("keeps the first date of a badge", async () => {
    const s = await store();
    await scope.users("badge");
    const id = scope.id("badge");
    await s.addBadges(id, ["streak-7"], 1000);
    await s.addBadges(id, ["streak-7", "candles-10"], 2000);
    expect(await s.badges(id)).toEqual([
      { id: "streak-7", earnedAt: 1000 },
      { id: "candles-10", earnedAt: 2000 },
    ]);
  });

  it("removes visits and badges with their user", async () => {
    const s = await store();
    const id = scope.id("cascade");
    await s.addVisit(id, NEW_YEAR[0]!);
    await s.addBadges(id, ["streak-7"], 1000);
    await scope.db.user.delete({ where: { id } });
    expect(await s.visitDays(id)).toEqual([]);
    expect(await s.badges(id)).toEqual([]);
  });
});
