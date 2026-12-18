import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import express from "express";
import { afterEach, describe, expect, it } from "vitest";
import { GUEST_TOKEN_MAX_AGE_DAYS, apiErrorSchema } from "@church/shared";
import { issueGuestToken } from "../services/guestToken";
import { requireGuest } from "./requireGuest";

const SECRET = "test-secret-test-secret-test-secret-1234";
const DAY = 24 * 60 * 60 * 1000;
let server: Server | undefined;

async function start(now?: () => number) {
  const app = express();
  app.get("/who", requireGuest({ secret: SECRET, now }), (req, res) => {
    res.json({ data: { guestId: req.guestId } });
  });
  server = createServer(app);
  await new Promise<void>((resolve) => server!.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return (authorization?: string) =>
    fetch(`http://127.0.0.1:${port}/who`, {
      headers: authorization === undefined ? {} : { authorization },
    });
}

afterEach(async () => {
  await new Promise((resolve) => (server ? server.close(resolve) : resolve(undefined)));
  server = undefined;
});

async function expectUnauthorized(res: Response) {
  expect(res.status).toBe(401);
  expect(apiErrorSchema.parse(await res.json()).error.code).toBe("UNAUTHORIZED");
}

describe("requireGuest", () => {
  it("accepts a valid token and sets the guest id", async () => {
    const get = await start();
    const { token, guestId } = issueGuestToken(SECRET);
    const res = await get(`Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ data: { guestId } });
  });

  it("refuses a missing header", async () => {
    const get = await start();
    await expectUnauthorized(await get());
  });

  it("refuses a malformed header", async () => {
    const get = await start();
    const { token } = issueGuestToken(SECRET);
    await expectUnauthorized(await get(token));
    await expectUnauthorized(await get(`Basic ${token}`));
    await expectUnauthorized(await get("Bearer"));
    await expectUnauthorized(await get("Bearer a b"));
  });

  it("refuses a tampered token", async () => {
    const get = await start();
    const { token } = issueGuestToken(SECRET);
    const [payload, signature] = token.split(".") as [string, string];
    const forged = Buffer.from(
      JSON.stringify({ guestId: "11111111-1111-4111-8111-111111111111", issuedAt: Date.now() }),
    ).toString("base64url");
    await expectUnauthorized(await get(`Bearer ${forged}.${signature}`));
    await expectUnauthorized(await get(`Bearer ${payload}.AAAA`));
  });

  it("refuses a token signed with another secret", async () => {
    const get = await start();
    const { token } = issueGuestToken("another-secret-another-secret-123456");
    await expectUnauthorized(await get(`Bearer ${token}`));
  });

  it("refuses an expired token", async () => {
    const issued = Date.now();
    const { token } = issueGuestToken(SECRET, issued);
    const get = await start(() => issued + (GUEST_TOKEN_MAX_AGE_DAYS + 1) * DAY);
    await expectUnauthorized(await get(`Bearer ${token}`));
  });
});
