import { z } from "zod";

// The daily verse (Spec 27). The rotation rule lives here so the server and its tests agree.

export const VERSE_PATH = "/api/verse/today";

/** Language the client asks for. The server falls back to it when a language has no verses. */
export const DEFAULT_VERSE_LANGUAGE = "en";

/** Requests per minute per IP address for the verse route. */
export const VERSE_REQUESTS_PER_MINUTE_PER_IP = 60;

/** A short language code such as `en` or `pt-BR`. */
export const verseLanguageSchema = z.string().regex(/^[a-z]{2}(-[A-Z]{2})?$/);

export const verseQuerySchema = z.object({ language: verseLanguageSchema.optional() }).strict();

const MS_PER_DAY = 86_400_000;

/** Whole days since 1970-01-01 in UTC. The day changes exactly at UTC midnight. */
export function utcDayNumber(nowMs: number): number {
  return Math.floor(nowMs / MS_PER_DAY);
}

/** The UTC date as `YYYY-MM-DD`. */
export function utcDateString(nowMs: number): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

/** Which verse (0-based) a day shows: `dayNumber mod count`, never negative. `count` must be at least 1. */
export function verseIndexFor(dayNumber: number, count: number): number {
  if (!Number.isInteger(count) || count < 1) throw new RangeError("count must be at least 1");
  return ((dayNumber % count) + count) % count;
}

export const verseResponseSchema = z.object({
  data: z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    language: z.string().min(1).max(10),
    reference: z.string().min(1).max(200),
    text: z.string().min(1).max(5000),
  }),
});

export type VerseResponse = z.infer<typeof verseResponseSchema>;
export type TodaysVerse = VerseResponse["data"];
