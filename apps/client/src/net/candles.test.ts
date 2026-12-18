import { describe, expect, it } from "vitest";
import { readCandle } from "./candles";

describe("readCandle", () => {
  const good = {
    id: "c1",
    slotId: "slot:chapel-1-01",
    ownerName: "Ann",
    ownerKey: "k",
    intention: "",
    expiresAt: 1234,
  };

  it("reads a well-formed candle", () => {
    expect(readCandle(good)).toEqual(good);
  });

  it("drops fields it does not know and refuses a malformed candle", () => {
    expect(readCandle({ ...good, extra: 1 })).toEqual(good);
    expect(readCandle({ ...good, expiresAt: "soon" })).toBeNull();
    expect(readCandle({ ...good, expiresAt: Number.NaN })).toBeNull();
    expect(readCandle({ id: "x" })).toBeNull();
    expect(readCandle(null)).toBeNull();
  });
});
