import { describe, expect, it } from "vitest";
import { REPORT_REASONS, reportExcerptEntrySchema, reportReasonSchema } from "./report";

describe("report reasons", () => {
  it("has the agreed list without duplicates", () => {
    expect([...REPORT_REASONS]).toEqual([
      "harassment",
      "inappropriate_language",
      "spam",
      "inappropriate_name",
      "other",
    ]);
    expect(new Set(REPORT_REASONS).size).toBe(REPORT_REASONS.length);
  });

  it("validates reasons", () => {
    expect(reportReasonSchema.safeParse("spam").success).toBe(true);
    expect(reportReasonSchema.safeParse("Spam").success).toBe(false);
  });

  it("validates an excerpt entry", () => {
    const entry = { name: "Bob", text: "hi", at: 1, isTarget: true };
    expect(reportExcerptEntrySchema.safeParse(entry).success).toBe(true);
    expect(reportExcerptEntrySchema.safeParse({ ...entry, isTarget: "yes" }).success).toBe(false);
  });
});
