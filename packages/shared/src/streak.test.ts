import { describe, expect, it } from "vitest";
import { streakFor } from "./streak";
import { utcDayNumber } from "./verse";

const day = (date: string) => utcDayNumber(Date.parse(date));
const days = (...dates: string[]) => dates.map(day);

describe("streakFor", () => {
  it("is 0 with no visits", () => {
    expect(streakFor([], day("2026-12-25"))).toBe(0);
  });

  it("counts consecutive days ending today", () => {
    expect(streakFor(days("2026-12-23", "2026-12-24", "2026-12-25"), day("2026-12-25"))).toBe(3);
  });

  it("still counts yesterday's run before today's visit", () => {
    expect(streakFor(days("2026-12-23", "2026-12-24"), day("2026-12-25"))).toBe(2);
  });

  it("is 0 when the last visit is older than yesterday", () => {
    expect(streakFor(days("2026-12-22", "2026-12-23"), day("2026-12-25"))).toBe(0);
  });

  it("stops at a gap", () => {
    expect(streakFor(days("2026-12-22", "2026-12-23", "2026-12-25"), day("2026-12-25"))).toBe(1);
  });

  it("crosses month and year ends", () => {
    expect(streakFor(days("2026-02-28", "2026-03-01"), day("2026-03-01"))).toBe(2);
    expect(streakFor(days("2026-12-31", "2027-01-01"), day("2027-01-01"))).toBe(2);
  });

  it("ignores order, duplicates and days after today", () => {
    const visits = days("2026-12-25", "2026-12-24", "2026-12-25", "2026-12-26");
    expect(streakFor(visits, day("2026-12-25"))).toBe(2);
  });
});
