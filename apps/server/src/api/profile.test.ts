import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import express from "express";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  PROFILE_PATH,
  PROFILE_READS_PER_MINUTE_PER_IP,
  apiErrorSchema,
  profileResponseSchema,
  type Avatar,
  type Unlock,
} from "@church/shared";
import { issueGuestToken } from "../services/guestToken";
import { createBadgeService } from "../services/badgeService";
import { createIdentityService, type VerifyAccountToken } from "../services/identity";
import { createProfileService } from "../services/profileService";
import { createMemoryProfileStore } from "../services/profileStore";
import { createMemoryProgressStore } from "../services/progressStore";
import { createUserService } from "../services/userService";
import { createMemoryUserStore } from "../services/userStore";
import { createUnlockService } from "../services/unlockService";
import { createProfileRouter } from "./profile";

const SECRET = "test-secret-test-secret-test-secret-1234";
const fake: VerifyAccountToken = async (token) => /^session\.(\w+)\.sig$/.exec(token)?.[1] ?? null;
const avatar: Avatar = { bodyPreset: "woman", outfitColor: "plum", outfitStyle: "outfit-2" };
const NOW = Date.parse("2026-12-25T12:00:00Z");
let server: Server | undefined;

async function start(list: readonly Unlock[] = []) {
  const userStore = createMemoryUserStore();
  const users = createUserService({ store: userStore });
  const store = createMemoryProfileStore();
  const identity = createIdentityService({ secret: SECRET, users, verifyAccountToken: fake });
  const app = express();
  const progressStore = createMemoryProgressStore();
  const progress = createBadgeService({ store: progressStore, now: () => NOW });
  const service = createProfileService({ store });
  const unlocks = createUnlockService({
    progress: progressStore,
    profiles: store,
    unlocks: list,
  });
  app.use(createProfileRouter({ identity, service, progress, unlocks }));
  server = createServer(app);
  await new Promise<void>((resolve) => server!.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  const get = (token: string | null) =>
    fetch(`http://127.0.0.1:${port}${PROFILE_PATH}`, {
      headers: token ? { authorization: `Bearer ${token}` } : {},
    });
  return { userStore, users, store, progressStore, progress, get };
}

afterEach(async () => {
  vi.restoreAllMocks();
  await new Promise((resolve) => (server ? server.close(resolve) : resolve(undefined)));
  server = undefined;
});

const dataOf = async (res: Response) => {
  expect(res.status).toBe(200);
  return profileResponseSchema.parse(await res.json()).data;
};

async function expectError(res: Response, status: number, code: string) {
  expect(res.status).toBe(status);
  expect(apiErrorSchema.parse(await res.json()).error.code).toBe(code);
}

describe("GET /api/profile", () => {
  it("refuses a missing or forged token", async () => {
    const { get } = await start();
    await expectError(await get(null), 401, "UNAUTHORIZED");
    await expectError(await get("nope.nope"), 401, "UNAUTHORIZED");
  });

  it("answers a guest their own profile only", async () => {
    const { store, get } = await start();
    const mine = issueGuestToken(SECRET);
    const other = issueGuestToken(SECRET);
    await store.save(mine.guestId, "Ann", avatar);
    await store.save(other.guestId, "Bob", avatar);
    expect(await dataOf(await get(mine.token))).toEqual({
      displayName: "Ann",
      avatar,
      unlockedItems: [],
      isAccount: false,
      streak: 0,
      badges: [],
    });
  });

  it("answers an account the profile of its row, marked as an account", async () => {
    const { users, store, get } = await start();
    const made = await users.link({ authId: "a" });
    if (!made.ok) throw new Error("expected a row");
    await store.save(made.userId, "Ann", avatar);
    expect(await dataOf(await get("session.a.sig"))).toMatchObject({
      displayName: "Ann",
      isAccount: true,
    });
  });

  it("answers nulls before the first join", async () => {
    const { get } = await start();
    expect(await dataOf(await get(issueGuestToken(SECRET).token))).toEqual({
      displayName: null,
      avatar: null,
      unlockedItems: [],
      isAccount: false,
      streak: 0,
      badges: [],
    });
  });

  it("answers the caller's own streak and badges", async () => {
    const { progressStore, progress, get } = await start();
    const mine = issueGuestToken(SECRET);
    progressStore.setCandleCount(mine.guestId, 10);
    await progress.recordVisit(mine.guestId);
    expect(await dataOf(await get(mine.token))).toMatchObject({
      streak: 1,
      badges: [{ id: "candles-10", earnedAt: new Date(NOW).toISOString() }],
    });
    expect(await dataOf(await get(issueGuestToken(SECRET).token))).toMatchObject({
      streak: 0,
      badges: [],
    });
  });

  it("is 503 when only the visits cannot be read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { progressStore, get } = await start();
    progressStore.failAll = true;
    await expectError(await get(issueGuestToken(SECRET).token), 503, "UNAVAILABLE");
  });

  it("is 503 without a database, or with one that fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { store, userStore, get } = await start();
    const { token } = issueGuestToken(SECRET);
    store.offline = true;
    await expectError(await get(token), 503, "UNAVAILABLE");
    store.offline = false;
    store.failAll = true;
    await expectError(await get(token), 503, "UNAVAILABLE");
    userStore.offline = true;
    await expectError(await get("session.a.sig"), 503, "UNAVAILABLE");
  });

  it("limits reads per IP, before anything else", async () => {
    const { get } = await start();
    for (let i = 0; i < PROFILE_READS_PER_MINUTE_PER_IP; i += 1) await get(null);
    await expectError(await get(issueGuestToken(SECRET).token), 429, "RATE_LIMITED");
  });

  it("lists a reward added after the badge was earned", async () => {
    const list: readonly Unlock[] = [
      { itemId: "outfit-3", kind: "outfitStyle", badgeId: "streak-7" },
    ];
    const { get, progressStore } = await start(list);
    const { token, guestId } = issueGuestToken(SECRET);
    await progressStore.addBadges(guestId, ["streak-7"], NOW);
    expect((await dataOf(await get(token))).unlockedItems).toEqual(["outfit-3"]);
  });
});
