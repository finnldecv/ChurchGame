import { isWordChar, normalizeForMatch } from "./normalize";

export interface WordLists {
  /** Entries that match whole words only. Already normalized. */
  words: readonly string[];
  /** Entries that match anywhere, even inside a word. Already normalized. */
  substrings: readonly string[];
}

export interface FilterResult {
  /** The input with every hit replaced by `*`, one per original character. */
  text: string;
  flagged: boolean;
}

export type FilterText = (text: string) => FilterResult;

/** Normalizes list entries the same way as the text, so both sides compare equal. */
function prepare(entries: readonly string[]): string[] {
  const seen = new Set<string>();
  for (const entry of entries) {
    const normalized = normalizeForMatch(entry).text.trim();
    if (normalized) seen.add(normalized);
  }
  return [...seen];
}

/** Pure. Matches on a normalized copy and masks the original characters of each hit. */
export function createTextFilter(lists: WordLists): FilterText {
  const words = prepare(lists.words);
  const substrings = prepare(lists.substrings);

  return function filterText(text) {
    if (!text) return { text, flagged: false };
    const normalized = normalizeForMatch(text);
    const haystack = normalized.text;
    const masked = new Uint8Array(text.length);
    let flagged = false;

    const mark = (from: number, length: number) => {
      const start = normalized.spans[from]![0];
      const end = normalized.spans[from + length - 1]![1];
      for (let k = start; k < end; k++) masked[k] = 1;
      flagged = true;
    };

    for (const entry of substrings) {
      for (let at = haystack.indexOf(entry); at !== -1; at = haystack.indexOf(entry, at + 1)) {
        mark(at, entry.length);
      }
    }
    for (const entry of words) {
      for (let at = haystack.indexOf(entry); at !== -1; at = haystack.indexOf(entry, at + 1)) {
        const before = at === 0 || !isWordChar(haystack[at - 1]!);
        const afterAt = at + entry.length;
        const after = afterAt === haystack.length || !isWordChar(haystack[afterAt]!);
        if (before && after) mark(at, entry.length);
      }
    }

    if (!flagged) return { text, flagged: false };
    let out = "";
    for (let k = 0; k < text.length; k++) out += masked[k] ? "*" : text[k];
    return { text: out, flagged: true };
  };
}
