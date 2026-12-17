import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { WordLists } from "./textFilter";
import { normalizeForMatch } from "./normalize";

const LANGUAGE_CODE = /^[a-z]{2,3}$/;

function readEntries(file: string): string[] {
  const entries: string[] = [];
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const normalized = normalizeForMatch(trimmed).text.trim();
    if (normalized) entries.push(normalized);
  }
  return entries;
}

/**
 * Reads `<code>.txt` (whole words) and `<code>.substring.txt` (optional) for each language.
 * One entry per line, `#` starts a comment. Throws, so the server refuses to start, when a
 * language has no file or no entries: a silently empty filter looks like it works.
 */
export function loadWordLists(languages: readonly string[], dir: string): WordLists {
  const words = new Set<string>();
  const substrings = new Set<string>();
  for (const language of languages) {
    if (!LANGUAGE_CODE.test(language)) {
      throw new Error(`Invalid moderation language code "${language}" (use e.g. "en")`);
    }
    const wordsFile = join(dir, `${language}.txt`);
    if (!existsSync(wordsFile)) {
      throw new Error(`Moderation word list for "${language}" not found: ${wordsFile}`);
    }
    const entries = readEntries(wordsFile);
    if (entries.length === 0) {
      throw new Error(`Moderation word list for "${language}" has no entries: ${wordsFile}`);
    }
    entries.forEach((entry) => words.add(entry));
    const substringFile = join(dir, `${language}.substring.txt`);
    if (existsSync(substringFile)) readEntries(substringFile).forEach((e) => substrings.add(e));
  }
  return { words: [...words], substrings: [...substrings] };
}
