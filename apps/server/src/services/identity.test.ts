import { describe, expect, it, vi } from "vitest";
import { GUEST_TOKEN_MAX_AGE_DAYS } from "@church/shared";
import { issueGuestToken } from "./guestToken";
import { createIdentityService, type VerifyAccountToken } from "./identity";
import { createUserService } from "./userService";
import { createMemoryUserStore } from "./userStore";

const SECRET = "test-secret-test-secret-test-secret-1234";
const DAY = 24 * 60 * 60 * 1000;
// A session token has three parts. The fake accepts only this one.
const SESSION = "head.body.sig";
const verifyAccountToken: VerifyAccountToken = async (token) =>
  token === SESSION ? "user_a" : null;

function setup(over: { verify?: VerifyAccountToken | null; now?: () => number } = {}) {
  const store = createMemoryUserStore();
  const users = createUserService({ store, now: over.now });
  const identity = createIdentityService({
    secret: SECRET,
    users,
    verifyAccountToken: over.verify === null ? undefined : (over.verify ?? verifyAccountToken),
    now: over.now,
    timeoutMs: 50,
  });
  return { store, users, identity };
}

const invalid = { ok: false, reason: "invalid_token" };
const unavailable = { ok: false, reason: "account_unavailable" };

describe("guest token", () => {
  it("is the guest id, with or without a row, and makes no row", async () => {
    const { store, users, identity } = setup();
    const { token, guestId } = issueGuestToken(SECRET);
    const expected = { ok: true, userId: guestId, isAccount: false, banned: false };
    expect(await identity.resolve(token)).toEqual(expected);
    expect(store.records).toHaveLength(0);
    await users.ensureUser(guestId);
    expect(await identity.resolve(token)).toEqual(expected);
  });

  it("is refused when forged, expired or not a string", async () => {
    const { identity } = setup();
    expect(await identity.resolve("a.b")).toEqual(invalid);
    expect(await identity.resolve(issueGuestToken("x".repeat(40)).token)).toEqual(invalid);
    const old = issueGuestToken(SECRET, Date.now() - (GUEST_TOKEN_MAX_AGE_DAYS + 1) * DAY);
    expect(await identity.resolve(old.token)).toEqual(invalid);
    for (const junk of [undefined, 5, "", "a".repeat(5000)]) {
      expect(await identity.resolve(junk)).toEqual(invalid);
    }
  });

  it("is refused once its row has been upgraded", async () => {
    const { users, identity } = setup();
    const { token, guestId } = issueGuestToken(SECRET);
    await users.link({ authId: "user_a", guestId });
    expect(await identity.resolve(token)).toEqual(invalid);
  });

  it("reports a ban", async () => {
    const { store, users, identity } = setup();
    const { token, guestId } = issueGuestToken(SECRET);
    await users.ensureUser(guestId);
    store.ban(guestId, Date.now() + DAY);
    expect(await identity.resolve(token)).toMatchObject({ ok: true, banned: true });
  });

  it("still works when the database is down, hangs or is not there", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { token, guestId } = issueGuestToken(SECRET);
    const expected = { ok: true, userId: guestId, isAccount: false, banned: false };

    const down = setup();
    down.store.failAll = true;
    expect(await down.identity.resolve(token)).toEqual(expected);

    const hanging = setup();
    hanging.store.findById = () => new Promise(() => {});
    expect(await hanging.identity.resolve(token)).toEqual(expected);

    const none = setup();
    none.store.offline = true;
    expect(await none.identity.resolve(token)).toEqual(expected);
    vi.restoreAllMocks();
  });
});

describe("session token", () => {
  it("is the linked user", async () => {
    const { users, identity } = setup();
    const { guestId } = issueGuestToken(SECRET);
    await users.link({ authId: "user_a", guestId });
    expect(await identity.resolve(SESSION)).toEqual({
      ok: true,
      userId: guestId,
      isAccount: true,
      banned: false,
    });
  });

  it("is refused when the provider refuses it, or no row is linked yet", async () => {
    const { identity } = setup();
    expect(await identity.resolve("expired.session.token")).toEqual(invalid);
    expect(await identity.resolve(SESSION)).toEqual(invalid);
  });

  it("is refused when accounts are not configured", async () => {
    const { identity } = setup({ verify: null });
    expect(await identity.resolve(SESSION)).toEqual(invalid);
  });

  it("reports a ban", async () => {
    const { store, users, identity } = setup();
    const made = await users.link({ authId: "user_a" });
    if (!made.ok) throw new Error("expected a row");
    store.ban(made.userId, Date.now() + DAY);
    expect(await identity.resolve(SESSION)).toMatchObject({ ok: true, banned: true });
  });

  it("is unavailable when the database is down, hangs or is not there", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const down = setup();
    down.store.failAll = true;
    expect(await down.identity.resolve(SESSION)).toEqual(unavailable);

    const hanging = setup();
    hanging.store.findByAuthId = () => new Promise(() => {});
    expect(await hanging.identity.resolve(SESSION)).toEqual(unavailable);

    const none = setup();
    none.store.offline = true;
    expect(await none.identity.resolve(SESSION)).toEqual(unavailable);
    vi.restoreAllMocks();
  });
});
