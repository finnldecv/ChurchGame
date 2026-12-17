import { describe, expect, it } from "vitest";
import { RECONNECT_GRACE_SECONDS } from "@church/shared";
import { RECONNECT_MAX_ATTEMPTS, backoffFromDelays, reconnectDelaysMs } from "./reconnect";

describe("reconnectDelaysMs", () => {
  it("doubles from 1 s, three attempts, with the shared grace window", () => {
    expect(reconnectDelaysMs(RECONNECT_GRACE_SECONDS)).toEqual([1000, 2000, 4000]);
  });

  it("never lists more attempts than the budget", () => {
    expect(reconnectDelaysMs(600).length).toBe(RECONNECT_MAX_ATTEMPTS);
  });

  it("drops attempts that would start after the grace window", () => {
    expect(reconnectDelaysMs(5)).toEqual([1000, 2000]);
    expect(reconnectDelaysMs(1)).toEqual([]);
  });

  it("keeps total waiting inside the window", () => {
    const total = reconnectDelaysMs(20).reduce((a, b) => a + b, 0);
    expect(total).toBeLessThan(20_000);
  });
});

describe("backoffFromDelays", () => {
  it("maps attempt numbers (from 1) to delays and stays on the last one", () => {
    const backoff = backoffFromDelays([1000, 2000, 4000]);
    expect(backoff(1)).toBe(1000);
    expect(backoff(2)).toBe(2000);
    expect(backoff(3)).toBe(4000);
    expect(backoff(9)).toBe(4000);
  });
});
