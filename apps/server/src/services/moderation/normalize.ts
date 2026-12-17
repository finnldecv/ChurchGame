/** Characters that show nothing but can split a word: zero-width space, joiners, BOM, soft hyphen. */
const INVISIBLE = new RegExp("[\\u200B-\\u200D\\u2060\\uFEFF\\u00AD]", "g");

/**
 * Cleans text before every other check: NFC, no zero-width or control characters, whitespace
 * runs become one space, trimmed. Zero-width characters are a classic filter bypass.
 */
export function cleanText(text: string): string {
  return text
    .normalize("NFC")
    .replace(INVISIBLE, "")
    .replace(/\s+/g, " ")
    .replace(/\p{Cc}/gu, "")
    .trim();
}

/** Look-alikes that stand in for letters. Applied after lowercasing. */
const LOOK_ALIKES: Record<string, string> = {
  "0": "o",
  "1": "i",
  "3": "e",
  "4": "a",
  "5": "s",
  "7": "t",
  "@": "a",
  $: "s",
};

/** Half-open range `[start, end)` of UTF-16 indexes in the original text. */
export type Span = readonly [start: number, end: number];

export interface Normalized {
  /** The text to match on. */
  text: string;
  /** For each character of `text`, the span of original characters it came from. */
  spans: Span[];
}

interface Item {
  ch: string;
  start: number;
  end: number;
}

const WORD_CHAR = /[\p{L}\p{N}]/u;

/** True for a letter or digit of the normalized text (used for word boundaries). */
export function isWordChar(ch: string): boolean {
  return WORD_CHAR.test(ch);
}

/**
 * Normalizes text for matching and keeps a map back to the original, so a hit can be masked
 * over exactly the characters the player typed. Steps: NFD and strip combining marks, `đ` to
 * `d`, lowercase, look-alikes, drop one separator between single letters (`b.a.d`), collapse a
 * letter repeated 3+ times to 2.
 */
export function normalizeForMatch(text: string): Normalized {
  // 1. Per code point: strip marks, lowercase, map look-alikes. Every produced character
  //    remembers the original span; marks widen the span of the letter before them.
  const items: Item[] = [];
  let index = 0;
  for (const cp of text) {
    const start = index;
    const end = index + cp.length;
    index = end;
    const last = items[items.length - 1];
    if (/^\p{M}$/u.test(cp)) {
      if (last) last.end = end;
      continue;
    }
    if (/^\s$/u.test(cp)) {
      if (last?.ch === " ") last.end = end;
      else items.push({ ch: " ", start, end });
      continue;
    }
    const base = cp
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .toLowerCase();
    if (base === "") {
      if (last) last.end = end;
      continue;
    }
    for (const unit of base) {
      items.push({ ch: LOOK_ALIKES[unit] ?? unit, start, end });
    }
  }

  // 2. Drop separators in a chain of 3+ single letters that share one separator (`b.a.d`,
  //    `b a d`). A lone single-letter word next to a normal word ("x bad") is left alone.
  const candidates: { at: number; ch: string }[] = [];
  for (let k = 1; k < items.length - 1; k++) {
    if (!isWordChar(items[k]!.ch) && runIsSingle(items, k - 1) && runIsSingle(items, k + 1)) {
      candidates.push({ at: k, ch: items[k]!.ch });
    }
  }
  const dropped = new Set<number>();
  candidates.forEach((candidate, n) => {
    const next = candidates[n + 1];
    if (next && next.at === candidate.at + 2 && next.ch === candidate.ch) {
      dropped.add(candidate.at);
      dropped.add(next.at);
    }
  });
  const kept = items.filter((_, k) => !dropped.has(k));

  // 3. A letter repeated 3 or more times becomes 2; the second keeps the whole span.
  const out: Item[] = [];
  let run = 0;
  for (const item of kept) {
    const prev = out[out.length - 1];
    if (prev && prev.ch === item.ch && isWordChar(item.ch)) {
      run++;
      if (run >= 3) {
        prev.end = item.end;
        continue;
      }
    } else {
      run = 1;
    }
    out.push({ ...item });
  }

  return {
    text: out.map((item) => item.ch).join(""),
    spans: out.map((item) => [item.start, item.end] as const),
  };
}

/** True if the character at `at` is a word character forming a whole word of length 1. */
function runIsSingle(items: Item[], at: number): boolean {
  if (!isWordChar(items[at]!.ch)) return false;
  const before = at === 0 || !isWordChar(items[at - 1]!.ch);
  const after = at === items.length - 1 || !isWordChar(items[at + 1]!.ch);
  return before && after;
}
