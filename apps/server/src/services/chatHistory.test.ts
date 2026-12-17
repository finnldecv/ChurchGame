import { describe, expect, it } from "vitest";
import { createChatHistory, type HistoryEntry } from "./chatHistory";

function entry(n: number, at = n * 1000): HistoryEntry {
  return { senderId: `s${n}`, senderKey: `k${n}`, name: `N${n}`, text: `m${n}`, at };
}

describe("chat history", () => {
  it("returns the newest entries first", () => {
    const history = createChatHistory(5);
    for (let i = 1; i <= 3; i++) history.add(entry(i));
    const texts = history.recent({ count: 10, windowMs: 1e9, now: 4000 }).map((e) => e.text);
    expect(texts).toEqual(["m3", "m2", "m1"]);
  });

  it("keeps only the last `capacity` entries", () => {
    const history = createChatHistory(3);
    for (let i = 1; i <= 7; i++) history.add(entry(i));
    expect(history.size).toBe(3);
    const texts = history.recent({ count: 10, windowMs: 1e9, now: 8000 }).map((e) => e.text);
    expect(texts).toEqual(["m7", "m6", "m5"]);
  });

  it("limits the count", () => {
    const history = createChatHistory(10);
    for (let i = 1; i <= 8; i++) history.add(entry(i));
    expect(history.recent({ count: 2, windowMs: 1e9, now: 9000 }).map((e) => e.text)).toEqual([
      "m8",
      "m7",
    ]);
  });

  it("cuts at the time window", () => {
    const history = createChatHistory(10);
    for (let i = 1; i <= 5; i++) history.add(entry(i));
    // now 6000 ms, window 2500 ms: only entries at 4000 and 5000 and later qualify.
    const texts = history.recent({ count: 10, windowMs: 2500, now: 6000 }).map((e) => e.text);
    expect(texts).toEqual(["m5", "m4"]);
  });

  it("is empty when nothing is recent, and after clear", () => {
    const history = createChatHistory(3);
    expect(history.recent({ count: 5, windowMs: 1000, now: 0 })).toEqual([]);
    history.add(entry(1));
    expect(history.recent({ count: 5, windowMs: 10, now: 99_000 })).toEqual([]);
    history.clear();
    expect(history.size).toBe(0);
    expect(history.recent({ count: 5, windowMs: 1e9, now: 2000 })).toEqual([]);
  });
});
