import { beforeEach, describe, expect, it } from "vitest";
import { readableIntention, useCandleStore, type ClientCandle } from "./candleStore";

const candle = (slotId: string, id = "c1", intention = ""): ClientCandle => ({
  id,
  slotId,
  ownerName: "Ann",
  ownerKey: "key-ann",
  intention,
  styleId: "classic",
  expiresAt: 1,
});

describe("candleStore", () => {
  beforeEach(() => useCandleStore.getState().clear());

  it("adds a candle by slot, replacing the one before", () => {
    useCandleStore.getState().set(candle("s1", "a"));
    useCandleStore.getState().set(candle("s1", "b"));
    expect(useCandleStore.getState().candles.size).toBe(1);
    expect(useCandleStore.getState().candles.get("s1")?.id).toBe("b");
  });

  it("removes only the candle it was told about (a late remove must not delete its replacement)", () => {
    useCandleStore.getState().set(candle("s1", "b"));
    useCandleStore.getState().remove("s1", "a");
    expect(useCandleStore.getState().candles.get("s1")?.id).toBe("b");
    useCandleStore.getState().remove("s1", "b");
    expect(useCandleStore.getState().candles.size).toBe(0);
  });

  it("makes a new map on each change, so subscribers see it", () => {
    const before = useCandleStore.getState().candles;
    useCandleStore.getState().set(candle("s1"));
    expect(useCandleStore.getState().candles).not.toBe(before);
    expect(before.size).toBe(0);
  });

  it("opens the light modal and the read card one at a time, and closes both", () => {
    useCandleStore.getState().openLight("s1");
    expect(useCandleStore.getState().lightSlotId).toBe("s1");
    useCandleStore.getState().openRead("s2");
    expect(useCandleStore.getState().lightSlotId).toBeNull();
    expect(useCandleStore.getState().readSlotId).toBe("s2");
    useCandleStore.getState().close();
    expect(useCandleStore.getState().readSlotId).toBeNull();
  });

  it("takes an answer only while waiting for one", () => {
    useCandleStore.getState().openLight("s1");
    useCandleStore.getState().receive({ ok: false, reason: "slot_taken" });
    expect(useCandleStore.getState().result).toBeNull();
    useCandleStore.getState().setPending(true);
    useCandleStore.getState().receive({ ok: false, reason: "slot_taken" });
    expect(useCandleStore.getState().pending).toBe(false);
    expect(useCandleStore.getState().result).toEqual({ ok: false, reason: "slot_taken" });
  });

  it("treats a timeout as unavailable, only while waiting", () => {
    useCandleStore.getState().fail();
    expect(useCandleStore.getState().result).toBeNull();
    useCandleStore.getState().setPending(true);
    useCandleStore.getState().fail();
    expect(useCandleStore.getState().result).toEqual({ ok: false, reason: "unavailable" });
  });

  it("clears the result when sending again", () => {
    useCandleStore.getState().openLight("s1");
    useCandleStore.getState().setPending(true);
    useCandleStore.getState().receive({ ok: false, reason: "unavailable" });
    useCandleStore.getState().setPending(true);
    expect(useCandleStore.getState().result).toBeNull();
  });
});

describe("readableIntention", () => {
  it("returns the public text", () => {
    expect(readableIntention(candle("s1", "a", "For Mum"), new Set())).toBe("For Mum");
  });
  it("returns nothing for a private candle or a missing one", () => {
    expect(readableIntention(candle("s1"), new Set())).toBe("");
    expect(readableIntention(undefined, new Set())).toBe("");
  });
  it("hides the text of a muted or blocked owner", () => {
    expect(readableIntention(candle("s1", "a", "For Mum"), new Set(["key-ann"]))).toBe("");
    expect(readableIntention(candle("s1", "a", "For Mum"), new Set(["other"]))).toBe("For Mum");
  });
});
