import { describe, expect, it } from "vitest";
import { createRateLimiter } from "./rateLimiter";

function setup(limitPerSecond = 3) {
  let t = 0;
  const limiter = createRateLimiter({ limitPerSecond, now: () => t });
  return { limiter, advance: (ms: number) => (t += ms) };
}

describe("createRateLimiter", () => {
  it("allows up to the limit and blocks beyond it", () => {
    const { limiter } = setup(3);
    expect([1, 2, 3].map(() => limiter.allow("a"))).toEqual([true, true, true]);
    expect(limiter.allow("a")).toBe(false);
  });

  it("refills over time", () => {
    const { limiter, advance } = setup(3);
    for (let i = 0; i < 3; i++) limiter.allow("a");
    expect(limiter.allow("a")).toBe(false);
    advance(400); // 1.2 tokens
    expect(limiter.allow("a")).toBe(true);
    expect(limiter.allow("a")).toBe(false);
  });

  it("never stores more than one second of burst", () => {
    const { limiter, advance } = setup(3);
    advance(60_000);
    expect([1, 2, 3, 4].map(() => limiter.allow("a"))).toEqual([true, true, true, false]);
  });

  it("keeps keys independent", () => {
    const { limiter } = setup(1);
    expect(limiter.allow("a")).toBe(true);
    expect(limiter.allow("a")).toBe(false);
    expect(limiter.allow("b")).toBe(true);
  });

  it("forget resets a key", () => {
    const { limiter } = setup(1);
    limiter.allow("a");
    expect(limiter.allow("a")).toBe(false);
    limiter.forget("a");
    expect(limiter.allow("a")).toBe(true);
  });
});

describe("createRateLimiter burst", () => {
  it("supports a slow limit with a larger burst", () => {
    let t = 0;
    const limiter = createRateLimiter({ limitPerSecond: 10 / 60, burst: 10, now: () => t });
    for (let i = 0; i < 10; i++) expect(limiter.allow("ip")).toBe(true);
    expect(limiter.allow("ip")).toBe(false);
    t += 6_000; // one token refills every 6 s
    expect(limiter.allow("ip")).toBe(true);
    expect(limiter.allow("ip")).toBe(false);
  });
});
