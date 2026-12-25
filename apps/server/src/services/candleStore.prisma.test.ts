import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CANDLE_SLOT_IDS } from "@church/shared";
import { closeTestDb, openTestDb, testDbEnabled, type TestDbScope } from "./testDb";

// Runs only when TEST_DATABASE_URL is set (always in CI). It needs the migrations applied.
describe.skipIf(!testDbEnabled)("Prisma candle store", () => {
  let scope: TestDbScope;

  beforeAll(async () => {
    scope = await openTestDb();
  });

  afterAll(async () => {
    await scope?.cleanup();
    await closeTestDb();
  });

  it("inserts a candle and returns only unexpired rows from loadActive", async () => {
    const { createPrismaCandleStore } = await import("./candleStore");
    const store = createPrismaCandleStore();
    expect(store.available()).toBe(true);
    const now = Date.UTC(2026, 11, 18, 12, 0, 0);
    const slotId = CANDLE_SLOT_IDS[0]!;
    await scope.users("live", "old");
    const live = {
      id: crypto.randomUUID(),
      ownerGuestId: scope.id("live"),
      ownerName: "Ann",
      slotId,
      intention: "for peace",
      isPublic: true,
      styleId: "classic",
      litAt: now - 1000,
      expiresAt: now + 60_000,
    };
    const expired = {
      ...live,
      id: crypto.randomUUID(),
      ownerGuestId: scope.id("old"),
      intention: null,
      isPublic: false,
      litAt: now - 90_000_000,
      expiresAt: now,
    };
    await store.insert(live);
    await store.insert(expired);

    const mine = (await store.loadActive(now)).filter((row) =>
      row.ownerGuestId.startsWith(scope.prefix),
    );
    expect(mine).toEqual([live]);

    // A row written without a style (before Spec 52) reads as classic.
    const before = { ...live, id: crypto.randomUUID(), slotId: CANDLE_SLOT_IDS[1]! };
    await scope.db.candle.create({
      data: {
        ...before,
        styleId: undefined, // the column's default
        litAt: new Date(before.litAt),
        expiresAt: new Date(before.expiresAt),
      },
    });
    const loaded = (await store.loadActive(now)).find((row) => row.id === before.id);
    expect(loaded?.styleId).toBe("classic");
    await scope.db.candle.delete({ where: { id: before.id } });

    // The expired row stays in the table.
    const rows = await scope.db.candle.findMany({
      where: { ownerGuestId: { startsWith: scope.prefix } },
    });
    expect(rows).toHaveLength(2);
    const row = rows.find((r) => r.id === live.id)!;
    expect(row.litAt.toISOString()).toBe(new Date(live.litAt).toISOString());
    expect(row.expiresAt.getTime()).toBe(live.expiresAt);
    expect(row.isPublic).toBe(true);
    expect(rows.find((r) => r.id === expired.id)!.intention).toBeNull();
  });
});
