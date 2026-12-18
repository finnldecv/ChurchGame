import { describe, expect, it } from "vitest";
import { parseVerseFile, placeholderVerseRows } from "./seedVerses";

const v = (reference: string, text = "Some text") => ({ reference, text });
const file = (data: unknown) => JSON.stringify(data);

describe("parseVerseFile", () => {
  it("accepts a valid file and numbers positions from 0 per language", () => {
    const result = parseVerseFile(
      file([
        { language: "en", verses: [v("A 1:1"), v("A 1:2")] },
        { language: "vi", verses: [v("B 2:1")] },
      ]),
    );
    expect(result).toEqual({
      ok: true,
      rows: [
        { language: "en", position: 0, reference: "A 1:1", text: "Some text" },
        { language: "en", position: 1, reference: "A 1:2", text: "Some text" },
        { language: "vi", position: 0, reference: "B 2:1", text: "Some text" },
      ],
    });
  });

  it.each([
    ["an empty list", [], "at least one language"],
    ["an empty verse list", [{ language: "en", verses: [] }], "at least one verse"],
    ["a missing text", [{ language: "en", verses: [{ reference: "A 1:1" }] }], "text"],
    ["a too long text", [{ language: "en", verses: [v("A 1:1", "x".repeat(1001))] }], "text"],
    [
      "a duplicate reference",
      [{ language: "en", verses: [v("A 1:1"), v("A 1:1")] }],
      "duplicate reference",
    ],
    ["a bad language code", [{ language: "English", verses: [v("A 1:1")] }], "language"],
    [
      "a language listed twice",
      [
        { language: "en", verses: [v("A 1:1")] },
        { language: "en", verses: [v("B 1:1")] },
      ],
      "listed twice",
    ],
  ])("rejects %s with a readable message", (_name, data, fragment) => {
    const result = parseVerseFile(file(data));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain(fragment);
  });

  it("never throws on bad JSON", () => {
    expect(parseVerseFile("{not json")).toEqual({
      ok: false,
      error: "the verse file is not valid JSON",
    });
    expect(parseVerseFile("").ok).toBe(false);
    expect(parseVerseFile("null").ok).toBe(false);
  });
});

describe("placeholderVerseRows", () => {
  it("is obviously fake", () => {
    const rows = placeholderVerseRows();
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(row.reference).toMatch(/^TEST /);
      expect(row.text).toContain("Not scripture");
    }
  });
});
