import {
  DEFAULT_VERSE_LANGUAGE,
  VERSE_PATH,
  utcDateString,
  verseResponseSchema,
  type TodaysVerse,
} from "@church/shared";
import { useVerseStore } from "../stores/verseStore";
import { request } from "./api";

// The only code that calls the verse REST API (invariant 5). The response is parsed with the
// shared schema. The route is public: no token is sent.

export async function fetchTodaysVerse(): Promise<TodaysVerse> {
  const query = `?language=${encodeURIComponent(DEFAULT_VERSE_LANGUAGE)}`;
  const { data } = await request(`${VERSE_PATH}${query}`, verseResponseSchema, { method: "GET" });
  return data;
}

/**
 * Makes sure the store holds today's verse (UTC date): one request per page load per day. A fetch
 * that fails is not retried here; the next call (the next time the card opens) tries once more.
 * Never throws.
 */
export async function ensureTodaysVerse(
  fetchVerse: () => Promise<TodaysVerse> = fetchTodaysVerse,
  now: () => number = Date.now,
): Promise<void> {
  const today = utcDateString(now());
  if (!useVerseStore.getState().begin(today)) return;
  try {
    useVerseStore.getState().finish(await fetchVerse());
  } catch {
    useVerseStore.getState().fail(today);
  }
}
