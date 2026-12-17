import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import express from "express";
import { afterEach, describe, expect, it } from "vitest";
import {
  GUEST_PATH,
  GUEST_TOKEN_REQUESTS_PER_MINUTE,
  apiErrorSchema,
  guestResponseSchema,
} from "@church/shared";
import { verifyGuestToken } from "../services/guestToken";
import { createGuestRouter } from "./guest";

const SECRET = "test-secret-test-secret-test-secret-1234";
let server: Server | undefined;

async function start() {
  const app = express();
  app.use(createGuestRouter({ secret: SECRET }));
  server = createServer(app);
  await new Promise<void>((resolve) => server!.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return () => fetch(`http://127.0.0.1:${port}${GUEST_PATH}`, { method: "POST" });
}

afterEach(async () => {
  await new Promise((resolve) => (server ? server.close(resolve) : resolve(undefined)));
  server = undefined;
});

describe("POST /api/guest", () => {
  it("returns a token that verifies", async () => {
    const post = await start();
    const res = await post();
    expect(res.status).toBe(200);
    const { data } = guestResponseSchema.parse(await res.json());
    expect(verifyGuestToken(data.token, SECRET)).toEqual({ guestId: data.guestId });
  });

  it("answers 429 with an error body after the limit", async () => {
    const post = await start();
    for (let i = 0; i < GUEST_TOKEN_REQUESTS_PER_MINUTE; i++) {
      expect((await post()).status).toBe(200);
    }
    const res = await post();
    expect(res.status).toBe(429);
    expect(apiErrorSchema.parse(await res.json()).error.code).toBe("RATE_LIMITED");
  });
});
