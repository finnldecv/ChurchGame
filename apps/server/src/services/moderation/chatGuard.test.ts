import { describe, expect, it } from "vitest";
import { CHAT_MAX_LENGTH, DUPLICATE_WINDOW_MS } from "@church/shared";
import { createChatGuard } from "./chatGuard";

function setup(slowModeSeconds = 0) {
  let time = 1_000_000;
  let slow = slowModeSeconds;
  const guard = createChatGuard({ now: () => time, slowModeSeconds: () => slow });
  return {
    guard,
    advance: (ms: number) => {
      time += ms;
    },
    setSlow: (value: number) => {
      slow = value;
    },
  };
}

describe("checkChat", () => {
  it("returns the cleaned text when allowed", () => {
    const { guard } = setup();
    expect(guard.checkChat("a", "  hi   there ")).toEqual({ ok: true, text: "hi there" });
  });

  it("rejects text that is empty after cleanup", () => {
    const { guard } = setup();
    expect(guard.checkChat("a", " ​ ")).toEqual({ ok: false, reason: "empty" });
  });

  it("rejects text over the length limit, counting code points", () => {
    const { guard } = setup();
    expect(guard.checkChat("a", "x".repeat(CHAT_MAX_LENGTH)).ok).toBe(true);
    expect(guard.checkChat("b", "x".repeat(CHAT_MAX_LENGTH + 1))).toEqual({
      ok: false,
      reason: "too_long",
    });
    expect(guard.checkChat("c", "🙂".repeat(CHAT_MAX_LENGTH)).ok).toBe(true);
  });

  it("allows a burst, then rate limits, then refills", () => {
    const { guard, advance } = setup();
    for (let i = 0; i < 5; i++) expect(guard.checkChat("a", `m${i}`).ok).toBe(true);
    expect(guard.checkChat("a", "m5")).toEqual({ ok: false, reason: "rate_limited" });
    advance(2000); // 0.5 per second: one token after 2 s
    expect(guard.checkChat("a", "m6").ok).toBe(true);
  });

  it("limits each client on its own", () => {
    const { guard } = setup();
    for (let i = 0; i < 5; i++) guard.checkChat("a", `m${i}`);
    expect(guard.checkChat("b", "hello").ok).toBe(true);
  });

  it("does nothing when slow mode is off", () => {
    const { guard } = setup(0);
    expect(guard.checkChat("a", "one").ok).toBe(true);
    expect(guard.checkChat("a", "two").ok).toBe(true);
  });

  it("enforces the slow mode gap and tells how long to wait", () => {
    const { guard, advance } = setup(10);
    expect(guard.checkChat("a", "one").ok).toBe(true);
    advance(3000);
    expect(guard.checkChat("a", "two")).toEqual({
      ok: false,
      reason: "slow_mode",
      retryAfterMs: 7000,
    });
    advance(7000);
    expect(guard.checkChat("a", "two").ok).toBe(true);
  });

  it("reads the slow mode value on every call", () => {
    const { guard, advance, setSlow } = setup(0);
    expect(guard.checkChat("a", "one").ok).toBe(true);
    advance(1000);
    setSlow(30);
    expect(guard.checkChat("a", "two")).toMatchObject({ ok: false, reason: "slow_mode" });
    setSlow(0);
    expect(guard.checkChat("a", "two").ok).toBe(true);
  });

  it("rejects the same text twice in a row within the window", () => {
    const { guard, advance } = setup();
    expect(guard.checkChat("a", "amen").ok).toBe(true);
    advance(1000);
    expect(guard.checkChat("a", " amen ")).toEqual({ ok: false, reason: "duplicate" });
    advance(DUPLICATE_WINDOW_MS);
    expect(guard.checkChat("a", "amen").ok).toBe(true);
  });

  it("allows the same text after a different one", () => {
    const { guard } = setup();
    guard.checkChat("a", "amen");
    guard.checkChat("a", "peace");
    expect(guard.checkChat("a", "amen").ok).toBe(true);
  });

  it("a rejected message does not count as sent", () => {
    const { guard, advance } = setup(10);
    guard.checkChat("a", "one");
    advance(5000);
    guard.checkChat("a", "two"); // slow mode
    advance(5000);
    expect(guard.checkChat("a", "two").ok).toBe(true); // 10 s after "one"
  });

  it("forget clears a client's state", () => {
    const { guard } = setup(10);
    guard.checkChat("a", "one");
    guard.forget("a");
    expect(guard.checkChat("a", "one").ok).toBe(true);
  });
});
