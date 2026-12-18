import { describe, expect, it } from "vitest";
import {
  utcDateString,
  utcDayNumber,
  verseIndexFor,
  verseLanguageSchema,
  verseQuerySchema,
  verseResponseSchema,
} from "./verse";

describe("verseIndexFor", () => {
  it("is the day number modulo the count and wraps at the end", () => {
    expect(verseIndexFor(0, 3)).toBe(0);
    expect(verseIndexFor(1, 3)).toBe(1);
    expect(verseIndexFor(2, 3)).toBe(2);
    expect(verseIndexFor(3, 3)).toBe(0);
    expect(verseIndexFor(20_000, 7)).toBe(20_000 % 7);
  });

  it("handles a list of one", () => {
    expect(verseIndexFor(12_345, 1)).toBe(0);
  });

  it("is never negative, even before 1970", () => {
    for (const day of [-1, -2, -7, -100]) {
      const index = verseIndexFor(day, 5);
      expect(index).toBeGreaterThanOrEqual(0);
      expect(index).toBeLessThan(5);
    }
    expect(verseIndexFor(-1, 5)).toBe(4);
  });

  it("refuses an empty list", () => {
    expect(() => verseIndexFor(1, 0)).toThrow(RangeError);
    expect(() => verseIndexFor(1, 1.5)).toThrow(RangeError);
  });
});

describe("UTC day", () => {
  it("changes exactly at UTC midnight", () => {
    const midnight = Date.UTC(2026, 11, 18, 0, 0, 0);
    expect(utcDayNumber(midnight - 1)).toBe(utcDayNumber(midnight) - 1);
    expect(utcDayNumber(midnight)).toBe(utcDayNumber(midnight + 86_399_999));
    expect(utcDayNumber(midnight + 86_400_000)).toBe(utcDayNumber(midnight) + 1);
    expect(utcDateString(midnight - 1)).toBe("2026-12-17");
    expect(utcDateString(midnight)).toBe("2026-12-18");
  });

  it("counts from 1970-01-01", () => {
    expect(utcDayNumber(0)).toBe(0);
    expect(utcDayNumber(Date.UTC(1970, 0, 2))).toBe(1);
  });
});

describe("schemas", () => {
  it("accepts short language codes only", () => {
    for (const ok of ["en", "vi", "pt-BR"])
      expect(verseLanguageSchema.safeParse(ok).success).toBe(true);
    for (const bad of ["", "EN", "eng", "en-br", "en_US", "e", "en-"]) {
      expect(verseLanguageSchema.safeParse(bad).success).toBe(false);
    }
  });

  it("allows no query or a language, nothing else", () => {
    expect(verseQuerySchema.safeParse({}).success).toBe(true);
    expect(verseQuerySchema.safeParse({ language: "en" }).success).toBe(true);
    expect(verseQuerySchema.safeParse({ language: "en", x: "1" }).success).toBe(false);
  });

  it("parses a response", () => {
    const body = { data: { date: "2026-12-18", language: "en", reference: "R 1:1", text: "t" } };
    expect(verseResponseSchema.safeParse(body).success).toBe(true);
    expect(verseResponseSchema.safeParse({ data: { ...body.data, date: "x" } }).success).toBe(
      false,
    );
  });
});
