import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeTestDb, openTestDb, testDbEnabled, type TestDbScope } from "./testDb";

// Runs only when TEST_DATABASE_URL is set (always in CI). Needs the migration applied.
describe.skipIf(!testDbEnabled)("Phase 4 tables", () => {
  let t: TestDbScope;
  beforeAll(async () => {
    t = await openTestDb();
    await t.users("c", "p1", "p2", "g", "g2");
  });
  afterAll(async () => {
    await t?.cleanup();
    await closeTestDb();
  });

  const near = (date: Date) => Math.abs(date.getTime() - Date.now()) < 60_000;

  it("stores a candle, private by default", async () => {
    const expiresAt = new Date(Date.now() + 3_600_000);
    const made = await t.db.candle.create({
      data: { ownerGuestId: t.id("c"), ownerName: "Ann", slotId: "stand:1", expiresAt },
    });
    const row = await t.db.candle.findUniqueOrThrow({ where: { id: made.id } });
    expect(row.isPublic).toBe(false);
    expect(row.intention).toBeNull();
    expect(near(row.litAt)).toBe(true);
    expect(row.expiresAt.getTime()).toBe(expiresAt.getTime());
  });

  it("stores a prayer request with its defaults", async () => {
    const made = await t.db.prayerRequest.create({
      data: { authorGuestId: t.id("p1"), text: "Please pray" },
    });
    const row = await t.db.prayerRequest.findUniqueOrThrow({ where: { id: made.id } });
    expect(row.status).toBe("pending");
    expect(row.prayedCount).toBe(0);
    expect(near(row.createdAt)).toBe(true);
    expect(near(row.updatedAt)).toBe(true);
  });

  it("refuses a duplicate ack and removes acks with the request", async () => {
    const request = await t.db.prayerRequest.create({
      data: { authorGuestId: t.id("p2"), text: "Another" },
    });
    const key = { requestId: request.id, guestId: t.id("g") };
    const ack = await t.db.prayerAck.create({ data: key });
    expect(near(ack.createdAt)).toBe(true);
    await expect(t.db.prayerAck.create({ data: key })).rejects.toThrow();
    await t.db.prayerRequest.delete({ where: { id: request.id } });
    expect(await t.db.prayerAck.count({ where: { requestId: request.id } })).toBe(0);
  });

  it("refuses an ack for a missing request", async () => {
    await expect(
      t.db.prayerAck.create({ data: { requestId: "missing", guestId: t.id("g2") } }),
    ).rejects.toThrow();
  });

  it("stores a verse and refuses a duplicate (language, position)", async () => {
    const data = { language: t.id("l"), position: 0, reference: "TEST 0:1", text: "Fake" };
    const made = await t.db.dailyVerse.create({ data });
    const row = await t.db.dailyVerse.findUniqueOrThrow({ where: { id: made.id } });
    expect(row.reference).toBe("TEST 0:1");
    await expect(t.db.dailyVerse.create({ data })).rejects.toThrow();
  });
});

// In CI the seed ran with prisma/seed-fixtures/verses.ci.json (3 rows, language "tst").
describe.skipIf(!testDbEnabled || !process.env.SEED_VERSES_FILE)("seeded verses", () => {
  afterAll(closeTestDb);

  it("holds the fixture rows once, in position order", async () => {
    const t = await openTestDb();
    const rows = await t.db.dailyVerse.findMany({
      where: { language: "tst" },
      orderBy: { position: "asc" },
    });
    expect(rows.map((r) => r.position)).toEqual([0, 1, 2]);
    expect(rows.map((r) => r.reference)).toEqual(["TEST 0:1", "TEST 0:2", "TEST 0:3"]);
  });
});
