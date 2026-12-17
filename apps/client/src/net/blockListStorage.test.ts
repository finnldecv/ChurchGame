import { describe, expect, it } from "vitest";
import { BLOCK_LIST_MAX, BLOCK_LIST_STORAGE_KEY } from "@church/shared";
import { readBlockList, writeBlockList, type SavedBlockEntry } from "./blockListStorage";

const key = (n: number) => String(n).padStart(22, "k");
const entry = (n: number, mode: "mute" | "block" = "mute"): SavedBlockEntry => ({
  key: key(n),
  name: `Guest ${n}`,
  mode,
  at: 1000 + n,
});

function fakeStorage(initial?: string) {
  const data = new Map<string, string>();
  if (initial !== undefined) data.set(BLOCK_LIST_STORAGE_KEY, initial);
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  };
}

describe("blockListStorage", () => {
  it("round-trips a valid list", () => {
    const storage = fakeStorage();
    writeBlockList([entry(1), entry(2, "block")], storage);
    expect(readBlockList(storage)).toEqual([entry(1), entry(2, "block")]);
  });

  it("is empty when nothing is stored or storage is unavailable", () => {
    expect(readBlockList(fakeStorage())).toEqual([]);
    expect(readBlockList(undefined)).toEqual([]);
  });

  it("drops a wrong version and garbage without throwing", () => {
    expect(readBlockList(fakeStorage(JSON.stringify({ v: 2, entries: [entry(1)] })))).toEqual([]);
    expect(readBlockList(fakeStorage("not json {"))).toEqual([]);
    expect(readBlockList(fakeStorage("42"))).toEqual([]);
    expect(readBlockList(fakeStorage(JSON.stringify({ v: 1, entries: "x" })))).toEqual([]);
  });

  it("drops a bad entry and a duplicate key but keeps the rest", () => {
    const raw = JSON.stringify({
      v: 1,
      entries: [
        entry(1),
        { key: "bad", name: "x", mode: "mute", at: 1 },
        entry(1, "block"),
        entry(2),
      ],
    });
    expect(readBlockList(fakeStorage(raw)).map((e) => e.key)).toEqual([key(1), key(2)]);
  });

  it("cuts a list over the maximum", () => {
    const entries = Array.from({ length: BLOCK_LIST_MAX + 10 }, (_, i) => entry(i));
    const result = readBlockList(fakeStorage(JSON.stringify({ v: 1, entries })));
    expect(result.length).toBe(BLOCK_LIST_MAX);
  });

  it("does not throw when writing fails", () => {
    const failing = {
      getItem: () => null,
      setItem: () => {
        throw new Error("quota");
      },
    };
    expect(() => writeBlockList([entry(1)], failing)).not.toThrow();
  });
});
