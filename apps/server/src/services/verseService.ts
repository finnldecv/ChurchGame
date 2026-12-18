import {
  DEFAULT_VERSE_LANGUAGE,
  utcDateString,
  utcDayNumber,
  verseIndexFor,
  type TodaysVerse,
} from "@church/shared";
import type { StoredVerse, VerseStore } from "./verseStore";

/** How long a loaded list is used before the next read, so a re-seed shows up without a restart. */
export const VERSE_LIST_REFRESH_MS = 10 * 60 * 1000;

/** After a failed read, the kept copy is used for this long before the next try. */
const RETRY_MS = 30 * 1000;

export type VerseFailure = "not_found" | "unavailable";
export type VerseResult = { ok: true; value: TodaysVerse } | { ok: false; reason: VerseFailure };

export interface VerseService {
  /** Today's verse (UTC day) for a language, falling back to the default language. */
  today(language?: string): Promise<VerseResult>;
}

interface Options {
  store: VerseStore;
  /** Clock in ms. Injected so tests control the day. */
  now?: () => number;
  defaultLanguage?: string;
}

interface CachedList {
  verses: StoredVerse[];
  loadedAt: number;
  /** The verse chosen for a UTC date, so the rule runs once a day. */
  chosen: Map<string, StoredVerse>;
}

/**
 * Picks today's verse from the seeded list, `dayNumber mod count`. The list of each language is
 * kept in memory and re-read at most every 10 minutes; a failed read keeps serving the last good
 * copy. This service is the only writer of that cache. Logs hold codes and counts, never verse text.
 */
export function createVerseService({
  store,
  now = Date.now,
  defaultLanguage = DEFAULT_VERSE_LANGUAGE,
}: Options): VerseService {
  const lists = new Map<string, CachedList>();
  const loading = new Map<string, Promise<CachedList | null>>();

  async function load(language: string): Promise<CachedList | null> {
    const existing = lists.get(language);
    if (existing && now() - existing.loadedAt < VERSE_LIST_REFRESH_MS) return existing;
    // No database and nothing cached: nothing to serve.
    if (!existing && !store.available()) return null;
    const running = loading.get(language);
    if (running) return running;

    const started = (async () => {
      try {
        const verses = await store.list(language);
        const fresh: CachedList = { verses, loadedAt: now(), chosen: new Map() };
        lists.set(language, fresh);
        return fresh;
      } catch (error) {
        console.warn(
          `verse list not loaded (${language}, ${error instanceof Error ? error.name : "error"})`,
        );
        // Keep the last good copy, and try again in a short while rather than on every call.
        if (existing)
          existing.loadedAt = Math.max(existing.loadedAt, now() - VERSE_LIST_REFRESH_MS + RETRY_MS);
        return existing ?? null;
      } finally {
        loading.delete(language);
      }
    })();
    loading.set(language, started);
    return started;
  }

  function choose(list: CachedList, nowMs: number): StoredVerse {
    const date = utcDateString(nowMs);
    let verse = list.chosen.get(date);
    if (!verse) {
      verse = list.verses[verseIndexFor(utcDayNumber(nowMs), list.verses.length)]!;
      // Only today's choice is kept.
      list.chosen.clear();
      list.chosen.set(date, verse);
    }
    return verse;
  }

  return {
    async today(language = defaultLanguage) {
      const nowMs = now();
      let used = language;
      let list = await load(used);
      if (list === null) return { ok: false, reason: "unavailable" };
      if (list.verses.length === 0 && used !== defaultLanguage) {
        used = defaultLanguage;
        list = await load(used);
        if (list === null) return { ok: false, reason: "unavailable" };
      }
      if (list.verses.length === 0) return { ok: false, reason: "not_found" };
      const verse = choose(list, nowMs);
      return {
        ok: true,
        value: {
          date: utcDateString(nowMs),
          language: used,
          reference: verse.reference,
          text: verse.text,
        },
      };
    },
  };
}
