import { describe, expect, it } from "vitest";
import { createUserService, isBanned } from "./userService";
import { createMemoryUserStore } from "./userStore";

const GUEST = "11111111-1111-4111-8111-111111111111";

function setup() {
  const store = createMemoryUserStore();
  return { store, users: createUserService({ store }) };
}

describe("ensureUser", () => {
  it("makes one guest row, however often it is called", async () => {
    const { store, users } = setup();
    await Promise.all([users.ensureUser(GUEST), users.ensureUser(GUEST)]);
    expect(store.records).toEqual([
      { id: GUEST, authProviderId: null, role: "user", bannedUntil: null },
    ]);
  });

  it("does nothing without a database", async () => {
    const { store, users } = setup();
    store.offline = true;
    await users.ensureUser(GUEST);
    expect(store.records).toHaveLength(0);
  });
});

describe("link", () => {
  it("returns the account's row and ignores the guest id", async () => {
    const { store, users } = setup();
    const first = await users.link({ authId: "user_a" });
    const again = await users.link({ authId: "user_a", guestId: GUEST });
    expect(again).toEqual(first);
    expect(store.records).toHaveLength(1);
  });

  it("links the guest's row in place, made now if it has none", async () => {
    const { store, users } = setup();
    expect(await users.link({ authId: "user_a", guestId: GUEST })).toEqual({
      ok: true,
      userId: GUEST,
    });
    expect(await users.findByAuthId("user_a")).toMatchObject({ id: GUEST });
    expect(store.records).toHaveLength(1);
  });

  it("creates a new row when there is no guest id, or it is already linked", async () => {
    const { store, users } = setup();
    await users.link({ authId: "user_a", guestId: GUEST });
    const b = await users.link({ authId: "user_b", guestId: GUEST });
    const c = await users.link({ authId: "user_c" });
    expect(b).toMatchObject({ ok: true });
    expect(b).not.toEqual({ ok: true, userId: GUEST });
    expect(c).toMatchObject({ ok: true });
    expect(store.records).toHaveLength(3);
  });

  it("gives one row for two calls at once with one account id", async () => {
    for (const guestId of [undefined, GUEST]) {
      const { store, users } = setup();
      const [a, b] = await Promise.all([
        users.link({ authId: "user_a", guestId }),
        users.link({ authId: "user_a", guestId }),
      ]);
      expect(a).toEqual(b);
      expect(store.records.filter((row) => row.authProviderId === "user_a")).toHaveLength(1);
    }
  });

  it("refuses a banned guest without linking them, and a banned account", async () => {
    const { store, users } = setup();
    await users.ensureUser(GUEST);
    store.ban(GUEST, Date.now() + 60_000);
    expect(await users.link({ authId: "user_a", guestId: GUEST })).toEqual({
      ok: false,
      reason: "banned",
    });
    expect(await users.findByAuthId("user_a")).toBeNull();

    const made = await users.link({ authId: "user_b" });
    if (!made.ok) throw new Error("expected a row");
    store.ban(made.userId, Date.now() + 60_000);
    expect(await users.link({ authId: "user_b" })).toEqual({ ok: false, reason: "banned" });
  });
});

describe("isBanned", () => {
  it("is true only while bannedUntil is in the future", () => {
    expect(isBanned({ bannedUntil: null }, 1000)).toBe(false);
    expect(isBanned({ bannedUntil: 1000 }, 1000)).toBe(false);
    expect(isBanned({ bannedUntil: 1001 }, 1000)).toBe(true);
  });
});
