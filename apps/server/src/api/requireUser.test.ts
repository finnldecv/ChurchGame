import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import express from "express";
import { afterEach, describe, expect, it } from "vitest";
import { GUEST_TOKEN_MAX_AGE_DAYS, apiErrorSchema } from "@church/shared";
import { issueGuestToken } from "../services/guestToken";
import { createIdentityService, type IdentityService } from "../services/identity";
import { createUserService } from "../services/userService";
import { createMemoryUserStore } from "../services/userStore";
import { requireUser } from "./requireUser";

const SECRET = "test-secret-test-secret-test-secret-1234";
const DAY = 24 * 60 * 60 * 1000;
let server: Server | undefined;

function memoryIdentity(now?: () => number) {
  const store = createMemoryUserStore();
  const users = createUserService({ store, now });
  return { store, users, identity: createIdentityService({ secret: SECRET, users, now }) };
}

async function start(identity: IdentityService = memoryIdentity().identity) {
  const app = express();
  app.all("/who", requireUser({ identity }), (req, res) => {
    res.json({ data: { guestId: req.guestId } });
  });
  server = createServer(app);
  await new Promise<void>((resolve) => server!.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return (authorization?: string, method = "GET") =>
    fetch(`http://127.0.0.1:${port}/who`, {
      method,
      headers: authorization === undefined ? {} : { authorization },
    });
}

afterEach(async () => {
  await new Promise((resolve) => (server ? server.close(resolve) : resolve(undefined)));
  server = undefined;
});

async function expectError(res: Response, status: number, code: string) {
  expect(res.status).toBe(status);
  expect(apiErrorSchema.parse(await res.json()).error.code).toBe(code);
}

describe("requireUser", () => {
  it("accepts a valid guest token and sets the user id", async () => {
    const get = await start();
    const { token, guestId } = issueGuestToken(SECRET);
    const res = await get(`Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ data: { guestId } });
  });

  it("refuses a missing or malformed header", async () => {
    const get = await start();
    const { token } = issueGuestToken(SECRET);
    for (const header of [undefined, token, `Basic ${token}`, "Bearer", "Bearer a b"]) {
      await expectError(await get(header), 401, "UNAUTHORIZED");
    }
  });

  it("refuses a tampered, foreign or expired token", async () => {
    const issued = Date.now();
    const { token } = issueGuestToken(SECRET, issued);
    const [payload] = token.split(".") as [string, string];
    const foreign = issueGuestToken("another-secret-another-secret-123456").token;
    const get = await start(
      memoryIdentity(() => issued + (GUEST_TOKEN_MAX_AGE_DAYS + 1) * DAY).identity,
    );
    for (const bad of [`${payload}.AAAA`, foreign, token]) {
      await expectError(await get(`Bearer ${bad}`), 401, "UNAUTHORIZED");
    }
  });

  it("lets a banned player read but not write", async () => {
    const { store, users, identity } = memoryIdentity();
    const { token, guestId } = issueGuestToken(SECRET);
    await users.ensureUser(guestId);
    store.ban(guestId, Date.now() + DAY);
    const call = await start(identity);
    expect((await call(`Bearer ${token}`)).status).toBe(200);
    for (const method of ["POST", "DELETE"]) {
      await expectError(await call(`Bearer ${token}`, method), 403, "FORBIDDEN");
    }
  });

  it("answers unavailable for an account that cannot be checked", async () => {
    const identity: IdentityService = {
      resolve: async () => ({ ok: false, reason: "account_unavailable" }),
    };
    const get = await start(identity);
    await expectError(await get("Bearer a.b.c"), 503, "UNAVAILABLE");
  });
});
