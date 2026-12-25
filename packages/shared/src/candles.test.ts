import { describe, expect, it } from "vitest";
import {
  CANDLE_FAILURES,
  CANDLE_INTENTION_MAX_LENGTH,
  CANDLE_LIFETIME_HOURS,
  CANDLE_LIFETIME_MS,
  CANDLE_SLOT_IDS,
  CANDLE_STYLES,
  candleStyleFor,
  candleSlotNumber,
  isCandleSlotId,
  lightCandleSchema,
} from "./candles";
import { CANDLE_SLOT_COUNT } from "./furniture";
import { MESSAGE, candleResultSchema } from "./messages";

const SLOT = CANDLE_SLOT_IDS[0]!;

describe("lightCandleSchema", () => {
  it("is private by default and has no intention", () => {
    expect(lightCandleSchema.parse({ slotId: SLOT })).toEqual({
      slotId: SLOT,
      intention: "",
      isPublic: false,
      styleId: "classic",
    });
  });

  it("keeps a public flag with text", () => {
    const parsed = lightCandleSchema.parse({ slotId: SLOT, intention: "For Mum", isPublic: true });
    expect(parsed).toEqual({
      slotId: SLOT,
      intention: "For Mum",
      isPublic: true,
      styleId: "classic",
    });
  });

  it("treats a public flag with no text (or only spaces) as private", () => {
    expect(lightCandleSchema.parse({ slotId: SLOT, isPublic: true }).isPublic).toBe(false);
    expect(lightCandleSchema.parse({ slotId: SLOT, intention: " \n\t ", isPublic: true })).toEqual({
      slotId: SLOT,
      intention: "",
      isPublic: false,
      styleId: "classic",
    });
  });

  it("accepts a known style only", () => {
    expect(lightCandleSchema.parse({ slotId: SLOT, styleId: "classic" }).styleId).toBe("classic");
    expect(lightCandleSchema.safeParse({ slotId: SLOT, styleId: "golden" }).success).toBe(false);
    expect(lightCandleSchema.safeParse({ slotId: SLOT, styleId: 1 }).success).toBe(false);
  });

  it("trims and collapses whitespace", () => {
    const parsed = lightCandleSchema.parse({
      slotId: SLOT,
      intention: "  for \n\n  my   family  ",
    });
    expect(parsed.intention).toBe("for my family");
  });

  it("accepts up to four times the length (the server cuts after filtering) and refuses more", () => {
    const limit = CANDLE_INTENTION_MAX_LENGTH * 4;
    expect(
      lightCandleSchema.safeParse({ slotId: SLOT, intention: "a".repeat(limit) }).success,
    ).toBe(true);
    expect(
      lightCandleSchema.safeParse({ slotId: SLOT, intention: "a".repeat(limit + 1) }).success,
    ).toBe(false);
  });

  it("refuses extra fields, wrong types and a missing or oversize slot id", () => {
    expect(lightCandleSchema.safeParse({ slotId: SLOT, owner: "x" }).success).toBe(false);
    expect(lightCandleSchema.safeParse({ slotId: SLOT, isPublic: "yes" }).success).toBe(false);
    expect(lightCandleSchema.safeParse({ slotId: SLOT, intention: 5 }).success).toBe(false);
    expect(lightCandleSchema.safeParse({}).success).toBe(false);
    expect(lightCandleSchema.safeParse({ slotId: "" }).success).toBe(false);
    expect(lightCandleSchema.safeParse({ slotId: "s".repeat(65) }).success).toBe(false);
    expect(lightCandleSchema.safeParse(null).success).toBe(false);
  });
});

describe("candle styles", () => {
  it("has the classic candle only, and reads an unknown id as classic", () => {
    expect(CANDLE_STYLES.map((style) => style.id)).toEqual(["classic"]);
    expect(candleStyleFor("from-a-later-version").id).toBe("classic");
    expect(candleStyleFor(undefined).id).toBe("classic");
  });
});

describe("candle slots", () => {
  it("lists the 12 slots and numbers them from 1", () => {
    expect(CANDLE_SLOT_IDS).toHaveLength(CANDLE_SLOT_COUNT);
    expect(candleSlotNumber(CANDLE_SLOT_IDS[0]!)).toBe(1);
    expect(candleSlotNumber(CANDLE_SLOT_IDS[11]!)).toBe(12);
    expect(candleSlotNumber("slot:nowhere")).toBe(0);
  });

  it("knows its own ids only", () => {
    expect(isCandleSlotId(SLOT)).toBe(true);
    expect(isCandleSlotId("pew:nave-L1")).toBe(false);
  });
});

describe("candle messages", () => {
  it("names the two messages", () => {
    expect(MESSAGE.lightCandle).toBe("lightCandle");
    expect(MESSAGE.candleResult).toBe("candleResult");
  });

  it("validates a result, with a reason from the fixed list only", () => {
    expect(candleResultSchema.safeParse({ ok: true }).success).toBe(true);
    for (const reason of CANDLE_FAILURES) {
      expect(candleResultSchema.safeParse({ ok: false, reason }).success).toBe(true);
    }
    expect(candleResultSchema.safeParse({ ok: false, reason: "nope" }).success).toBe(false);
  });
});

describe("candle lifetime", () => {
  it("is really 24 hours (Spec 28 task 3)", () => {
    expect(CANDLE_LIFETIME_HOURS).toBe(24);
    expect(CANDLE_LIFETIME_MS).toBe(86_400_000);
  });
});
