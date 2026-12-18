import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { PRAYER_REQUESTS_PATH, apiErrorSchema } from "@church/shared";
import { createApp } from "./app";
import { config } from "./config";

let server: Server | undefined;

async function start() {
  server = createServer(createApp());
  await new Promise<void>((resolve) => server!.listen(0, "127.0.0.1", resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

afterEach(async () => {
  await new Promise((resolve) => (server ? server.close(resolve) : resolve(undefined)));
  server = undefined;
});

describe("CORS preflight for the prayer wall", () => {
  for (const method of ["GET", "POST", "DELETE"]) {
    it(`allows ${method} with the Authorization header from the client origin`, async () => {
      const base = await start();
      const res = await fetch(`${base}${PRAYER_REQUESTS_PATH}/x`, {
        method: "OPTIONS",
        headers: {
          origin: config.CLIENT_ORIGIN,
          "access-control-request-method": method,
          "access-control-request-headers": "authorization,content-type",
        },
      });
      expect(res.status).toBeLessThan(300);
      expect(res.headers.get("access-control-allow-origin")).toBe(config.CLIENT_ORIGIN);
      expect(res.headers.get("access-control-allow-methods")).toContain(method);
      const headers = (res.headers.get("access-control-allow-headers") ?? "").toLowerCase();
      expect(headers).toContain("authorization");
    });
  }
});

describe("error shape", () => {
  it("answers a malformed JSON body with 400 in the error shape", async () => {
    const base = await start();
    const res = await fetch(`${base}${PRAYER_REQUESTS_PATH}`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: "Bearer x" },
      body: "{not json",
    });
    expect(res.status).toBe(400);
    expect(apiErrorSchema.parse(await res.json()).error.code).toBe("VALIDATION_ERROR");
  });

  it("keeps an unknown route as 404 in the error shape", async () => {
    const base = await start();
    const res = await fetch(`${base}/nope`);
    expect(res.status).toBe(404);
    expect(apiErrorSchema.parse(await res.json()).error.code).toBe("NOT_FOUND");
  });
});
