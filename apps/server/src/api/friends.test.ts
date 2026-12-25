import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import express from "express";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  FRIENDS_PATH,
  FRIEND_WRITES_PER_MINUTE_PER_IP,
  apiErrorSchema,
  friendAcceptPath,
  friendHallPath,
  friendHallResponseSchema,
  friendPath,
  friendsResponseSchema,
} from "@church/shared";
import { createFriendService } from "../services/friendService";
import { createMemoryFriendStore } from "../services/friendStore";
import { issueGuestToken } from "../services/guestToken";
import { createIdentityService, type VerifyAccountToken } from "../services/identity";
import { createPresenceService } from "../services/presenceService";
import { deriveUserKey } from "../services/userKey";
import { createUserService } from "../services/userService";
import { createMemoryUserStore } from "../services/userStore";
import { createFriendsRouter } from "./friends";

const SECRET = "test-secret-test-secret-test-secret-1234";
const fake: VerifyAccountToken = async (token) => /^session\.(\w+)\.sig$/.exec(token)?.[1] ?? null;
const UNKNOWN_ID = "0b0f5a1e-2c1a-4f55-9a1e-000000000000";
let server: Server | undefined;

async function start() {
  const userStore = createMemoryUserStore();
  const users = createUserService({ store: userStore });
  const store = createMemoryFriendStore();
  const presence = createPresenceService();
  const service = createFriendService({ store, presence, secret: SECRET });
  const identity = createIdentityService({ secret: SECRET, users, verifyAccountToken: fake });
  const app = express();
  app.use(createFriendsRouter({ identity, service }));
  server = createServer(app);
  await new Promise<void>((resolve) => server!.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  const call = (method: string, path: string, token: string | null) =>
    fetch(`http://127.0.0.1:${port}${path}`, {
      method,
      headers: token ? { authorization: `Bearer ${token}` } : {},
    });

  async function account(name: string) {
    const made = await users.link({ authId: name });
    if (!made.ok) throw new Error("expected a row");
    store.setName(made.userId, name);
    return { id: made.userId, token: `session.${name}.sig` };
  }
  const ann = await account("ann");
  const bob = await account("bob");
  const cy = await account("cy");
  /** Ann asked Bob. Returns the friendship id. */
  async function asked() {
    await store.seed(ann.id, bob.id, "pending");
    return store.records[0]!.id;
  }
  const join = (userId: string, hall: number) => {
    presence.enter(userId, {
      userId,
      userKey: deriveUserKey(userId, SECRET),
      roomId: `room-${hall}`,
      hall,
    });
    presence.setBlocked(userId, new Set());
  };
  return { userStore, store, presence, call, ann, bob, cy, asked, join };
}

afterEach(async () => {
  vi.restoreAllMocks();
  await new Promise((resolve) => (server ? server.close(resolve) : resolve(undefined)));
  server = undefined;
});

const ROUTES = [
  ["GET", FRIENDS_PATH],
  ["POST", friendAcceptPath(UNKNOWN_ID)],
  ["DELETE", friendPath(UNKNOWN_ID)],
  ["POST", friendHallPath(UNKNOWN_ID)],
] as const;

async function expectError(res: Response, status: number, code: string) {
  expect(res.status).toBe(status);
  expect(apiErrorSchema.parse(await res.json()).error.code).toBe(code);
}

describe("friends routes", () => {
  it("refuse no token, a forged one and a guest on every route", async () => {
    const { call } = await start();
    for (const [method, path] of ROUTES) {
      await expectError(await call(method, path, null), 401, "UNAUTHORIZED");
      await expectError(await call(method, path, "nope.nope"), 401, "UNAUTHORIZED");
      await expectError(await call(method, path, issueGuestToken(SECRET).token), 403, "FORBIDDEN");
    }
  });

  it("list only the caller's rows, with no ids or rooms of anyone", async () => {
    const { call, ann, bob, cy, asked } = await start();
    const id = await asked();
    const res = await call("GET", FRIENDS_PATH, bob.token);
    const text = await res.text();
    expect(text).not.toContain(ann.id);
    expect(text).not.toContain(bob.id);
    expect(friendsResponseSchema.parse(JSON.parse(text)).data.items).toEqual([
      expect.objectContaining({ id, name: "ann", status: "pending", incoming: true }),
    ]);
    const others = await call("GET", FRIENDS_PATH, cy.token);
    expect(friendsResponseSchema.parse(await others.json()).data.items).toEqual([]);
  });

  it("answer NOT_FOUND for another player's friendship, and change nothing", async () => {
    const { call, cy, ann, asked, store } = await start();
    const id = await asked();
    await expectError(await call("POST", friendAcceptPath(id), cy.token), 404, "NOT_FOUND");
    await expectError(await call("DELETE", friendPath(id), cy.token), 404, "NOT_FOUND");
    await expectError(await call("POST", friendHallPath(id), cy.token), 404, "NOT_FOUND");
    // The requester cannot accept their own request.
    await expectError(await call("POST", friendAcceptPath(id), ann.token), 404, "NOT_FOUND");
    expect(store.records[0]!.status).toBe("pending");
  });

  it("accept, give the hall, then remove", async () => {
    const { call, ann, bob, asked, join, store } = await start();
    const id = await asked();
    expect((await call("POST", friendAcceptPath(id), bob.token)).status).toBe(200);
    await expectError(await call("POST", friendHallPath(id), ann.token), 404, "NOT_FOUND");
    join(ann.id, 1);
    join(bob.id, 2);
    const hall = await call("POST", friendHallPath(id), ann.token);
    expect(friendHallResponseSchema.parse(await hall.json()).data).toEqual({
      roomId: "room-2",
      hall: 2,
    });
    expect((await call("DELETE", friendPath(id), ann.token)).status).toBe(200);
    expect(store.records).toHaveLength(0);
  });

  it("reject an id that is not an id, and answer 503 without a database", async () => {
    const { call, ann, store } = await start();
    await expectError(
      await call("DELETE", friendPath("1; drop"), ann.token),
      400,
      "VALIDATION_ERROR",
    );
    store.offline = true;
    await expectError(await call("GET", FRIENDS_PATH, ann.token), 503, "UNAVAILABLE");
    await expectError(await call("DELETE", friendPath(UNKNOWN_ID), ann.token), 503, "UNAVAILABLE");
  });

  it("let a banned account read but not write", async () => {
    const { call, ann, userStore } = await start();
    userStore.ban(ann.id, Date.now() + 60_000);
    expect((await call("GET", FRIENDS_PATH, ann.token)).status).toBe(200);
    await expectError(await call("DELETE", friendPath(UNKNOWN_ID), ann.token), 403, "FORBIDDEN");
  });

  it("limit a flood of writes", async () => {
    const { call, ann } = await start();
    const statuses: number[] = [];
    for (let i = 0; i <= FRIEND_WRITES_PER_MINUTE_PER_IP; i++) {
      statuses.push((await call("DELETE", friendPath(UNKNOWN_ID), ann.token)).status);
    }
    expect(statuses.at(-1)).toBe(429);
  });
});
