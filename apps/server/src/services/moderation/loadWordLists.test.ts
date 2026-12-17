import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadWordLists } from "./loadWordLists";

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "wordlists-"));
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe("loadWordLists", () => {
  it("reads entries, ignoring blank lines and comments, and normalizes them", () => {
    writeFileSync(join(dir, "aa.txt"), "# comment\n\nBlorp\n  Đuxo  \n");
    writeFileSync(join(dir, "aa.substring.txt"), "Zork\n");
    const lists = loadWordLists(["aa"], dir);
    expect(lists.words).toEqual(["blorp", "duxo"]);
    expect(lists.substrings).toEqual(["zork"]);
  });

  it("merges several languages and removes duplicates", () => {
    writeFileSync(join(dir, "aa.txt"), "blorp\n");
    writeFileSync(join(dir, "bb.txt"), "blorp\nflerg\n");
    expect(loadWordLists(["aa", "bb"], dir).words).toEqual(["blorp", "flerg"]);
  });

  it("treats a missing substring file as empty", () => {
    writeFileSync(join(dir, "aa.txt"), "blorp\n");
    expect(loadWordLists(["aa"], dir).substrings).toEqual([]);
  });

  it("throws a clear error for a missing file", () => {
    expect(() => loadWordLists(["xx"], dir)).toThrow(/"xx".*not found/);
  });

  it("throws for a file with no entries", () => {
    writeFileSync(join(dir, "aa.txt"), "# only a comment\n\n");
    expect(() => loadWordLists(["aa"], dir)).toThrow(/"aa".*no entries/);
  });

  it("rejects a language code that is not a plain code", () => {
    expect(() => loadWordLists(["../etc"], dir)).toThrow(/language/i);
  });
});
