import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import express from "express";
import { afterEach, describe, expect, it } from "vitest";
import {
  PRAYER_POSTS_PER_GUEST,
  PRAYER_REQUESTS_PATH,
  PRAYER_WRITES_PER_MINUTE_PER_IP,
  apiErrorSchema,
  deletePrayerRequestResponseSchema,
  listPrayerRequestsResponseSchema,
  postPrayerRequestResponseSchema,
  prayResponseSchema,
  prayerPrayPath,
  prayerRequestPath,
} from "@church/shared";
import { issueGuestToken } from "../services/guestToken";
import { createIdentityService } from "../services/identity";
import type { FilterText } from "../services/moderation/textFilter";
import { createPrayerService } from "../services/prayerService";
import { createMemoryPrayerStore, type MemoryPrayerStore } from "../services/prayerStore";
import { createUserService } from "../services/userService";
import { createMemoryUserStore } from "../services/userStore";
import { createPrayerWallRouter } from "./prayerWall";

const SECRET = "test-secret-test-secret-test-secret-1234";
const filterText: FilterText = (text) =>
  text.includes("heck")
    ? { text: text.replaceAll("heck", "****"), flagged: true }
    : { text, flagged: false };

let server: Server | undefined;

async function start() {
  const store: MemoryPrayerStore = createMemoryPrayerStore();
  // Guest tokens are issued at real time; start the test clock just after so their age is never negative.
  let clock = Date.now() + 60_000;
  const now = () => clock;
  const service = createPrayerService({ store, filterText, ensureUser: async () => {}, now });
  const app = express();
  app.use(express.json());
  const users = createUserService({ store: createMemoryUserStore(), now });
  const identity = createIdentityService({ secret: SECRET, users, now });
  app.use(createPrayerWallRouter({ identity, service, now }));
  server = createServer(app);
  await new Promise<void>((resolve) => server!.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;

  function call(token: string | null, method: string, path: string, body?: unknown) {
    const headers: Record<string, string> = {};
    if (token) headers.authorization = `Bearer ${token}`;
    if (body !== undefined) headers["content-type"] = "application/json";
    return fetch(`http://127.0.0.1:${port}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  }
  return { call, store, advance: (ms: number) => (clock += ms) };
}

afterEach(async () => {
  await new Promise((resolve) => (server ? server.close(resolve) : resolve(undefined)));
  server = undefined;
});

const guest = () => issueGuestToken(SECRET).token;

async function errorCode(res: Response) {
  return apiErrorSchema.parse(await res.json()).error.code;
}

async function createRequest(
  ctx: Awaited<ReturnType<typeof start>>,
  token: string,
  text = "Please pray for my family",
) {
  const res = await ctx.call(token, "POST", PRAYER_REQUESTS_PATH, { text });
  expect(res.status).toBe(200);
  ctx.advance(11_000);
  return postPrayerRequestResponseSchema.parse(await res.json()).data;
}

describe("authentication", () => {
  it("answers 401 on every route without a valid token", async () => {
    const ctx = await start();
    const id = "7b0e6b1e-2f51-4a0c-9f58-0b9f6c9d2a11";
    const calls = [
      ctx.call(null, "GET", PRAYER_REQUESTS_PATH),
      ctx.call("junk", "GET", PRAYER_REQUESTS_PATH),
      ctx.call(null, "POST", PRAYER_REQUESTS_PATH, { text: "hello there" }),
      ctx.call(null, "POST", prayerPrayPath(id)),
      ctx.call(null, "DELETE", prayerRequestPath(id)),
    ];
    for (const res of await Promise.all(calls)) {
      expect(res.status).toBe(401);
      expect(await errorCode(res)).toBe("UNAUTHORIZED");
    }
    expect(ctx.store.records).toHaveLength(0);
  });
});

describe("POST /api/prayer-requests", () => {
  it("creates a request: 200 with the item as its author sees it", async () => {
    const ctx = await start();
    const item = await createRequest(ctx, guest());
    expect(item).toMatchObject({ mine: true, status: "approved", prayedCount: 0 });
  });

  it("answers 400 for a bad body: too short, whitespace, extra fields, no body", async () => {
    const ctx = await start();
    const token = guest();
    for (const body of [{ text: "ab" }, { text: "   " }, { text: "abc", status: "approved" }, {}]) {
      const res = await ctx.call(token, "POST", PRAYER_REQUESTS_PATH, body);
      expect(res.status).toBe(400);
      expect(await errorCode(res)).toBe("VALIDATION_ERROR");
    }
    const none = await ctx.call(token, "POST", PRAYER_REQUESTS_PATH);
    expect(none.status).toBe(400);
    expect(ctx.store.records).toHaveLength(0);
  });

  it("holds a flagged request: masked, pending for the author, invisible to others", async () => {
    const ctx = await start();
    const a = guest();
    const b = guest();
    const item = await createRequest(ctx, a, "what the heck");
    expect(item).toMatchObject({ text: "what the ****", status: "pending" });
    const asB = listPrayerRequestsResponseSchema.parse(
      await (await ctx.call(b, "GET", PRAYER_REQUESTS_PATH)).json(),
    );
    expect(asB.data.items).toEqual([]);
    const asA = listPrayerRequestsResponseSchema.parse(
      await (await ctx.call(a, "GET", PRAYER_REQUESTS_PATH)).json(),
    );
    expect(asA.data.items[0]).toMatchObject({ status: "pending", text: "what the ****" });
  });

  it("answers 429 after the daily limit and for a post right after another", async () => {
    const ctx = await start();
    const token = guest();
    const quick = await ctx.call(token, "POST", PRAYER_REQUESTS_PATH, { text: "first request" });
    expect(quick.status).toBe(200);
    const tooSoon = await ctx.call(token, "POST", PRAYER_REQUESTS_PATH, { text: "second one" });
    expect(tooSoon.status).toBe(429);
    expect(await errorCode(tooSoon)).toBe("RATE_LIMITED");
    ctx.advance(11_000);
    for (let i = 1; i < PRAYER_POSTS_PER_GUEST; i++) await createRequest(ctx, token);
    const fourth = await ctx.call(token, "POST", PRAYER_REQUESTS_PATH, { text: "the fourth" });
    expect(fourth.status).toBe(429);
    expect(await errorCode(fourth)).toBe("RATE_LIMITED");
  });

  it("answers 429 per IP across all write routes", async () => {
    const ctx = await start();
    const id = "7b0e6b1e-2f51-4a0c-9f58-0b9f6c9d2a11";
    let limited = 0;
    for (let i = 0; i < PRAYER_WRITES_PER_MINUTE_PER_IP + 5; i++) {
      // A new guest each time, so only the IP rule can stop it.
      const res = await ctx.call(guest(), "POST", prayerPrayPath(id));
      if (res.status === 429) limited += 1;
      else expect(res.status).toBe(404);
    }
    expect(limited).toBeGreaterThanOrEqual(5);
  });

  it("answers 503 with no database", async () => {
    const ctx = await start();
    ctx.store.offline = true;
    const res = await ctx.call(guest(), "POST", PRAYER_REQUESTS_PATH, { text: "hello there" });
    expect(res.status).toBe(503);
    expect(await errorCode(res)).toBe("UNAVAILABLE");
  });
});

describe("GET /api/prayer-requests", () => {
  it("lists newest first with a cursor, and answers 400 for a bad query", async () => {
    const ctx = await start();
    const token = guest();
    const a = await createRequest(ctx, guest(), "request number one");
    const b = await createRequest(ctx, guest(), "request number two");
    const first = listPrayerRequestsResponseSchema.parse(
      await (await ctx.call(token, "GET", `${PRAYER_REQUESTS_PATH}?limit=1`)).json(),
    );
    expect(first.data.items.map((i) => i.id)).toEqual([b.id]);
    const second = listPrayerRequestsResponseSchema.parse(
      await (
        await ctx.call(
          token,
          "GET",
          `${PRAYER_REQUESTS_PATH}?limit=1&cursor=${encodeURIComponent(first.data.nextCursor!)}`,
        )
      ).json(),
    );
    expect(second.data.items.map((i) => i.id)).toEqual([a.id]);
    expect(second.data.nextCursor).toBeNull();

    for (const query of ["?limit=999", "?limit=abc", "?cursor=junk", "?extra=1"]) {
      const res = await ctx.call(token, "GET", `${PRAYER_REQUESTS_PATH}${query}`);
      expect(res.status).toBe(400);
      expect(await errorCode(res)).toBe("VALIDATION_ERROR");
    }
  });

  it("answers 503 with no database", async () => {
    const ctx = await start();
    ctx.store.offline = true;
    const res = await ctx.call(guest(), "GET", PRAYER_REQUESTS_PATH);
    expect(res.status).toBe(503);
  });
});

describe("POST /api/prayer-requests/:id/pray", () => {
  it("counts a prayer once, 409 for the author, 404 for unknown and held", async () => {
    const ctx = await start();
    const a = guest();
    const b = guest();
    const c = guest();
    const item = await createRequest(ctx, a);

    const first = prayResponseSchema.parse(
      await (await ctx.call(b, "POST", prayerPrayPath(item.id))).json(),
    );
    expect(first.data).toEqual({ prayedCount: 1, added: true });
    const again = prayResponseSchema.parse(
      await (await ctx.call(b, "POST", prayerPrayPath(item.id))).json(),
    );
    expect(again.data).toEqual({ prayedCount: 1, added: false });

    const own = await ctx.call(a, "POST", prayerPrayPath(item.id));
    expect(own.status).toBe(409);
    expect(await errorCode(own)).toBe("OWN_REQUEST");

    const second = prayResponseSchema.parse(
      await (await ctx.call(c, "POST", prayerPrayPath(item.id))).json(),
    );
    expect(second.data.prayedCount).toBe(2);

    const unknown = await ctx.call(
      b,
      "POST",
      prayerPrayPath("7b0e6b1e-2f51-4a0c-9f58-0b9f6c9d2a11"),
    );
    expect(unknown.status).toBe(404);
    expect(await errorCode(unknown)).toBe("NOT_FOUND");

    const held = await createRequest(ctx, a, "heck");
    expect((await ctx.call(b, "POST", prayerPrayPath(held.id))).status).toBe(404);
  });

  it("answers 400 for an id that is not a uuid, and 503 with no database", async () => {
    const ctx = await start();
    const token = guest();
    const bad = await ctx.call(token, "POST", prayerPrayPath("not-a-uuid"));
    expect(bad.status).toBe(400);
    ctx.store.offline = true;
    const off = await ctx.call(
      token,
      "POST",
      prayerPrayPath("7b0e6b1e-2f51-4a0c-9f58-0b9f6c9d2a11"),
    );
    expect(off.status).toBe(503);
  });

  it("answers 429 when one guest presses too fast", async () => {
    const ctx = await start();
    const b = guest();
    const id = "7b0e6b1e-2f51-4a0c-9f58-0b9f6c9d2a11";
    const statuses: number[] = [];
    for (let i = 0; i < 8; i++)
      statuses.push((await ctx.call(b, "POST", prayerPrayPath(id))).status);
    expect(statuses).toContain(429);
  });
});

describe("DELETE /api/prayer-requests/:id", () => {
  it("lets the author delete, 404 for another guest and for a repeat", async () => {
    const ctx = await start();
    const a = guest();
    const b = guest();
    const item = await createRequest(ctx, a);

    const other = await ctx.call(b, "DELETE", prayerRequestPath(item.id));
    expect(other.status).toBe(404);
    expect(await errorCode(other)).toBe("NOT_FOUND");
    expect(ctx.store.records).toHaveLength(1);

    const res = await ctx.call(a, "DELETE", prayerRequestPath(item.id));
    expect(res.status).toBe(200);
    expect(deletePrayerRequestResponseSchema.parse(await res.json()).data.deleted).toBe(true);
    expect(ctx.store.records).toHaveLength(0);

    const list = listPrayerRequestsResponseSchema.parse(
      await (await ctx.call(b, "GET", PRAYER_REQUESTS_PATH)).json(),
    );
    expect(list.data.items).toEqual([]);
    expect((await ctx.call(a, "DELETE", prayerRequestPath(item.id))).status).toBe(404);
  });

  it("answers 400 for a bad id and 503 with no database", async () => {
    const ctx = await start();
    const token = guest();
    expect((await ctx.call(token, "DELETE", prayerRequestPath("nope"))).status).toBe(400);
    ctx.store.offline = true;
    const off = await ctx.call(
      token,
      "DELETE",
      prayerRequestPath("7b0e6b1e-2f51-4a0c-9f58-0b9f6c9d2a11"),
    );
    expect(off.status).toBe(503);
  });
});
