import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import express from "express";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  VERSE_PATH,
  VERSE_REQUESTS_PER_MINUTE_PER_IP,
  apiErrorSchema,
  verseResponseSchema,
} from "@church/shared";
import { createVerseService } from "../services/verseService";
import { createMemoryVerseStore } from "../services/verseStore";
import { createVerseRouter } from "./verse";

let server: Server | undefined;

async function start() {
  const store = createMemoryVerseStore();
  store.set("en", [
    { reference: "TEST 0:1", text: "A < B & C. Not scripture." },
    { reference: "TEST 1:1", text: "A < B & C. Not scripture." },
  ]);
  let clock = Date.UTC(2026, 11, 18, 12, 0, 0);
  const now = () => clock;
  const service = createVerseService({ store, now });
  const app = express();
  app.use(createVerseRouter({ service, now }));
  server = createServer(app);
  await new Promise<void>((resolve) => server!.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return {
    store,
    get: (query = "") => fetch(`http://127.0.0.1:${port}${VERSE_PATH}${query}`),
    advance: (ms: number) => {
      clock += ms;
    },
  };
}

afterEach(async () => {
  vi.restoreAllMocks();
  await new Promise<void>((resolve) => (server ? server.close(() => resolve()) : resolve()));
  server = undefined;
});

describe("GET /api/verse/today", () => {
  it("returns today's verse with no sign-in, text untouched", async () => {
    const ctx = await start();
    const res = await ctx.get();
    expect(res.status).toBe(200);
    const body = verseResponseSchema.parse(await res.json());
    expect(body.data).toMatchObject({ date: "2026-12-18", language: "en" });
    expect(body.data.text).toBe("A < B & C. Not scripture.");
  });

  it("gives the same verse twice in a day and the next one the next day", async () => {
    const ctx = await start();
    const a = verseResponseSchema.parse(await (await ctx.get("?language=en")).json());
    const b = verseResponseSchema.parse(await (await ctx.get("?language=en")).json());
    expect(b).toEqual(a);
    ctx.advance(86_400_000);
    const c = verseResponseSchema.parse(await (await ctx.get("?language=en")).json());
    expect(c.data.reference).not.toBe(a.data.reference);
  });

  it("falls back to the default language", async () => {
    const ctx = await start();
    const body = verseResponseSchema.parse(await (await ctx.get("?language=vi")).json());
    expect(body.data.language).toBe("en");
  });

  it("400 for a bad language or an unknown parameter", async () => {
    const ctx = await start();
    for (const q of [
      "?language=ENGLISH",
      "?language=en_US",
      "?language=en&x=1",
      "?language[]=en",
    ]) {
      const res = await ctx.get(q);
      expect(res.status).toBe(400);
      expect(apiErrorSchema.parse(await res.json()).error.code).toBe("VALIDATION_ERROR");
    }
  });

  it("404 when no language has verses", async () => {
    const ctx = await start();
    ctx.store.set("en", []);
    ctx.advance(11 * 60 * 1000);
    const res = await ctx.get();
    expect(res.status).toBe(404);
    expect(apiErrorSchema.parse(await res.json()).error.code).toBe("NOT_FOUND");
  });

  it("503 with no database", async () => {
    const ctx = await start();
    ctx.store.offline = true;
    const res = await ctx.get("?language=de");
    expect(res.status).toBe(503);
    expect(apiErrorSchema.parse(await res.json()).error.code).toBe("UNAVAILABLE");
  });

  it("429 after too many requests from one IP", async () => {
    const ctx = await start();
    for (let i = 0; i < VERSE_REQUESTS_PER_MINUTE_PER_IP; i += 1) {
      expect((await ctx.get()).status).toBe(200);
    }
    const res = await ctx.get();
    expect(res.status).toBe(429);
    expect(apiErrorSchema.parse(await res.json()).error.code).toBe("RATE_LIMITED");
  });
});
