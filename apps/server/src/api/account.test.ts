import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import express from "express";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ACCOUNT_LINKS_PER_MINUTE_PER_IP,
  ACCOUNT_LINK_PATH,
  accountLinkResponseSchema,
  apiErrorSchema,
  PRAYER_REQUESTS_PATH,
  listPrayerRequestsResponseSchema,
} from "@church/shared";
import { issueGuestToken } from "../services/guestToken";
import { createIdentityService, type VerifyAccountToken } from "../services/identity";
import { createPrayerService } from "../services/prayerService";
import { createMemoryPrayerStore } from "../services/prayerStore";
import { createUserService } from "../services/userService";
import { createMemoryUserStore } from "../services/userStore";
import { createAccountRouter } from "./account";
import { createPrayerWallRouter } from "./prayerWall";

const SECRET = "test-secret-test-secret-test-secret-1234";
// "session.<id>.sig" is a valid session token for account "<id>".
const fake: VerifyAccountToken = async (token) => /^session\.(\w+)\.sig$/.exec(token)?.[1] ?? null;
let server: Server | undefined;

async function start(verify: VerifyAccountToken | null = fake) {
  const store = createMemoryUserStore();
  const users = createUserService({ store });
  const app = express();
  app.use(express.json());
  app.use(createAccountRouter({ secret: SECRET, users, verifyAccountToken: verify ?? undefined }));
  server = createServer(app);
  await new Promise<void>((resolve) => server!.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  const link = (token: string | null, body?: unknown) =>
    fetch(`http://127.0.0.1:${port}${ACCOUNT_LINK_PATH}`, {
      method: "POST",
      headers: {
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(body === undefined ? {} : { "content-type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  return { store, users, link };
}

afterEach(async () => {
  vi.restoreAllMocks();
  await new Promise((resolve) => (server ? server.close(resolve) : resolve(undefined)));
  server = undefined;
});

const userIdOf = async (res: Response) => {
  expect(res.status).toBe(200);
  return accountLinkResponseSchema.parse(await res.json()).data.userId;
};

async function expectError(res: Response, status: number, code: string) {
  expect(res.status).toBe(status);
  expect(apiErrorSchema.parse(await res.json()).error.code).toBe(code);
}

describe("POST /api/account/link", () => {
  it("upgrades the guest in place, and repeating it answers the same id", async () => {
    const { store, link } = await start();
    const guest = issueGuestToken(SECRET);
    const body = { guestToken: guest.token };
    expect(await userIdOf(await link("session.a.sig", body))).toBe(guest.guestId);
    expect(await userIdOf(await link("session.a.sig", body))).toBe(guest.guestId);
    expect(store.records).toHaveLength(1);
  });

  it("returns an existing account and leaves the device's guest alone", async () => {
    const { store, link } = await start();
    const account = await userIdOf(await link("session.a.sig", {}));
    const guest = issueGuestToken(SECRET);
    expect(await userIdOf(await link("session.a.sig", { guestToken: guest.token }))).toBe(account);
    expect(store.records).toHaveLength(1);
  });

  it("makes a new id without a usable guest token", async () => {
    const { link } = await start();
    const taken = issueGuestToken(SECRET);
    await userIdOf(await link("session.a.sig", { guestToken: taken.token }));
    const forged = issueGuestToken("another-secret-another-secret-123456");
    const ids = [
      await userIdOf(await link("session.b.sig")),
      await userIdOf(await link("session.c.sig", { guestToken: forged.token })),
      await userIdOf(await link("session.d.sig", { guestToken: taken.token })),
    ];
    expect(ids).not.toContain(taken.guestId);
    expect(ids).not.toContain(forged.guestId);
    expect(new Set(ids).size).toBe(3);
  });

  it("gives one row for two calls at once for one account", async () => {
    const { store, link } = await start();
    const [a, b] = await Promise.all([link("session.a.sig", {}), link("session.a.sig", {})]);
    expect(await userIdOf(a)).toBe(await userIdOf(b));
    expect(store.records).toHaveLength(1);
  });

  it("refuses a missing or bad session token, and a guest token as one", async () => {
    const { store, link } = await start();
    for (const token of [null, "nope", issueGuestToken(SECRET).token]) {
      await expectError(await link(token, {}), 401, "UNAUTHORIZED");
    }
    expect(store.records).toHaveLength(0);
  });

  it("validates the body", async () => {
    const { link } = await start();
    await expectError(await link("session.a.sig", { guestToken: 5 }), 400, "VALIDATION_ERROR");
  });

  it("refuses a banned guest", async () => {
    const { store, users, link } = await start();
    const guest = issueGuestToken(SECRET);
    await users.ensureUser(guest.guestId);
    store.ban(guest.guestId, Date.now() + 60_000);
    await expectError(await link("session.a.sig", { guestToken: guest.token }), 403, "FORBIDDEN");
  });

  it("is unavailable without accounts configured, without a database or when it fails", async () => {
    const none = await start(null);
    await expectError(await none.link("session.a.sig", {}), 503, "UNAVAILABLE");
    await new Promise((resolve) => server!.close(resolve));

    const { store, link } = await start();
    store.offline = true;
    await expectError(await link("session.a.sig", {}), 503, "UNAVAILABLE");
    store.offline = false;
    store.failAll = true;
    vi.spyOn(console, "error").mockImplementation(() => {});
    await expectError(await link("session.a.sig", {}), 503, "UNAVAILABLE");
  });

  it("is rate limited per IP", async () => {
    const { link } = await start();
    for (let i = 0; i < ACCOUNT_LINKS_PER_MINUTE_PER_IP; i++) await link("nope", {});
    await expectError(await link("session.a.sig", {}), 429, "RATE_LIMITED");
  });
});

describe("a guest who signs up", () => {
  it("is the same person on another device: their request is still theirs", async () => {
    vi.spyOn(console, "info").mockImplementation(() => {});
    const users = createUserService({ store: createMemoryUserStore() });
    const identity = createIdentityService({ secret: SECRET, users, verifyAccountToken: fake });
    const service = createPrayerService({
      store: createMemoryPrayerStore(),
      filterText: (text) => ({ text, flagged: false }),
      ensureUser: users.ensureUser,
    });
    const app = express();
    app.use(express.json());
    app.use(createAccountRouter({ secret: SECRET, users, verifyAccountToken: fake }));
    app.use(createPrayerWallRouter({ identity, service }));
    server = createServer(app);
    await new Promise<void>((resolve) => server!.listen(0, "127.0.0.1", resolve));
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const call = (path: string, token: string, body?: unknown) =>
      fetch(`${base}${path}`, {
        method: body === undefined ? "GET" : "POST",
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });

    const guest = issueGuestToken(SECRET);
    await call(PRAYER_REQUESTS_PATH, guest.token, { text: "Please pray for my family" });
    await call(ACCOUNT_LINK_PATH, "session.a.sig", { guestToken: guest.token });

    // The second device has only the session.
    const res = await call(PRAYER_REQUESTS_PATH, "session.a.sig");
    const { data } = listPrayerRequestsResponseSchema.parse(await res.json());
    expect(data.items).toMatchObject([{ mine: true }]);
    // The guest token that was left behind no longer opens anything.
    expect((await call(PRAYER_REQUESTS_PATH, guest.token)).status).toBe(401);
  });
});
