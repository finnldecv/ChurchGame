import { afterAll, describe, expect, it } from "vitest";

// Runs only when TEST_DATABASE_URL is set (always in CI). It needs the migration applied and
// `prisma generate` run. Local runs without a database skip it.
const enabled = Boolean(process.env.DATABASE_URL);

describe.skipIf(!enabled)("Prisma report store", () => {
  afterAll(async () => {
    const { closeDb } = await import("./db");
    await closeDb();
  });

  it("stores a report with its defaults and the excerpt", async () => {
    const { getDb } = await import("./db");
    const { createPrismaReportStore } = await import("./reportStore");
    const db = await getDb()!;
    const marker = `test-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const store = createPrismaReportStore();
    expect(store.available()).toBe(true);
    const ids = [`${marker}-reporter`, `${marker}-target`];
    await db.user.createMany({ data: ids.map((id) => ({ id })) });
    try {
      await store.create({
        reporterGuestId: `${marker}-reporter`,
        targetGuestId: `${marker}-target`,
        targetName: "Bob",
        reason: "spam",
        chatExcerpt: [{ name: "Bob", text: "hi ****", at: 1, isTarget: true }],
        roomId: "room-test",
        hall: 2,
      });
      const rows = await db.report.findMany({ where: { targetGuestId: `${marker}-target` } });
      expect(rows).toHaveLength(1);
      const row = rows[0]!;
      expect(row.status).toBe("open");
      expect(row.reason).toBe("spam");
      expect(row.hall).toBe(2);
      expect(row.reporterGuestId).toBe(`${marker}-reporter`);
      expect(row.chatExcerpt).toEqual([{ name: "Bob", text: "hi ****", at: 1, isTarget: true }]);
      expect(Math.abs(row.createdAt.getTime() - Date.now())).toBeLessThan(60_000);
    } finally {
      await db.report.deleteMany({ where: { targetGuestId: `${marker}-target` } });
      await db.user.deleteMany({ where: { id: { in: ids } } });
    }
  });
});
