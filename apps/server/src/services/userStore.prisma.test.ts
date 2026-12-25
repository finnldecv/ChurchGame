import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CANDLE_SLOT_IDS } from "@church/shared";
import { closeTestDb, openTestDb, testDbEnabled, type TestDbScope } from "./testDb";

// Runs only when TEST_DATABASE_URL is set (always in CI). It needs the migrations applied.
describe.skipIf(!testDbEnabled)("Prisma user store", () => {
  let scope: TestDbScope;

  beforeAll(async () => {
    scope = await openTestDb();
  });

  afterAll(async () => {
    await scope?.cleanup();
    await closeTestDb();
  });

  async function store() {
    const { createPrismaUserStore } = await import("./userStore");
    return createPrismaUserStore();
  }

  it("makes one guest row however many ask at once, and leaves it unchanged after", async () => {
    const s = await store();
    const id = scope.id("ensure");
    await Promise.all(Array.from({ length: 10 }, () => s.ensure(id)));
    expect(await s.findById(id)).toEqual({
      id,
      authProviderId: null,
      role: "user",
      bannedUntil: null,
    });
    await s.linkGuest(id, scope.id("auth-ensure"));
    await s.ensure(id);
    expect((await s.findById(id))!.authProviderId).toBe(scope.id("auth-ensure"));
  });

  it("links a guest once, and never a second account onto the same row", async () => {
    const s = await store();
    const id = scope.id("link");
    await s.ensure(id);
    expect(await s.linkGuest(id, scope.id("auth-1"))).toMatchObject({ id });
    expect(await s.linkGuest(id, scope.id("auth-2"))).toBeNull();
    expect(await s.findByAuthId(scope.id("auth-1"))).toMatchObject({ id });
    expect(await s.findByAuthId(scope.id("auth-2"))).toBeNull();
  });

  it("answers null, not an error, when the account id is already on another row", async () => {
    const s = await store();
    const authId = scope.id("auth-taken");
    expect(await s.createAccount(authId)).toMatchObject({ authProviderId: authId });
    expect(await s.createAccount(authId)).toBeNull();
    await s.ensure(scope.id("other"));
    expect(await s.linkGuest(scope.id("other"), authId)).toBeNull();
  });

  it("gives one row for many links at once with one account id", async () => {
    const { createUserService } = await import("./userService");
    const users = createUserService({ store: await store() });
    const authId = scope.id("auth-race");
    const guestId = scope.id("race-guest");
    const results = await Promise.all(
      Array.from({ length: 10 }, () => users.link({ authId, guestId })),
    );
    expect(new Set(results.map((r) => r.ok && r.userId)).size).toBe(1);
    expect(await scope.db.user.count({ where: { authProviderId: authId } })).toBe(1);
  });

  it("lets a brand new guest light a candle, post, pray and report", async () => {
    const [{ createUserService }, c, p, r, { createPrismaCandleStore }, ps, rs] = await Promise.all(
      [
        import("./userService"),
        import("./candleService"),
        import("./prayerService"),
        import("./reportService"),
        import("./candleStore"),
        import("./prayerStore"),
        import("./reportStore"),
      ],
    );
    const { ensureUser } = createUserService({ store: await store() });
    const filterText = (text: string) => ({ text, flagged: false });
    const author = scope.id("new-author");
    const reader = scope.id("new-reader");

    const candles = c.createCandleService({
      store: createPrismaCandleStore(),
      filterText,
      deriveKey: (id) => id,
      ensureUser,
    });
    // Its row is removed with this scope.
    const lit = await candles.light({
      guestId: author,
      ownerName: "Ann",
      slotId: CANDLE_SLOT_IDS[11]!,
      intention: "",
      isPublic: false,
      styleId: "classic",
    });
    expect(lit.ok).toBe(true);

    const prayers = p.createPrayerService({
      store: ps.createPrismaPrayerStore(),
      filterText,
      ensureUser,
    });
    const posted = await prayers.post({ guestId: author, text: "Please pray" });
    if (!posted.ok) throw new Error(posted.reason);
    expect(await prayers.pray({ guestId: reader, requestId: posted.value.id })).toEqual({
      ok: true,
      value: { added: true, prayedCount: 1 },
    });

    const reports = r.createReportService({ store: rs.createPrismaReportStore(), ensureUser });
    const { createChatHistory } = await import("./chatHistory");
    expect(
      await reports.report({
        reporter: { guestId: reader, sessionId: "s" },
        target: { guestId: scope.id("new-target"), userKey: "k", name: "Bob" },
        reason: "spam",
        roomId: "room",
        hall: 1,
        history: createChatHistory(5),
      }),
    ).toEqual({ ok: true });
    await scope.db.report.deleteMany({ where: { targetGuestId: scope.id("new-target") } });
  });
});
