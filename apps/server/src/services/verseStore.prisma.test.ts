import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeTestDb, openTestDb, testDbEnabled, type TestDbScope } from "./testDb";

// Runs only when TEST_DATABASE_URL is set (always in CI). It needs the migrations applied.
describe.skipIf(!testDbEnabled)("Prisma verse store", () => {
  let scope: TestDbScope;

  beforeAll(async () => {
    scope = await openTestDb();
  });

  afterAll(async () => {
    await scope?.cleanup();
    await closeTestDb();
  });

  it("returns a language's rows ordered by position, and nothing for another language", async () => {
    const { createPrismaVerseStore } = await import("./verseStore");
    const store = createPrismaVerseStore();
    expect(store.available()).toBe(true);
    const language = scope.prefix;
    // Inserted out of order on purpose. Placeholder text, not scripture.
    for (const position of [2, 0, 1]) {
      await scope.db.dailyVerse.create({
        data: {
          language,
          position,
          reference: `TEST ${position}:1`,
          text: `TEST ${position}:1 Not scripture.`,
        },
      });
    }
    const rows = await store.list(language);
    expect(rows.map((r) => r.reference)).toEqual(["TEST 0:1", "TEST 1:1", "TEST 2:1"]);
    expect(await store.list(`${language}x`)).toEqual([]);
  });
});
