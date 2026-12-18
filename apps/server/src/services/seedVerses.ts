import { z } from "zod";

// Pure: parses and validates the daily-verse data file (prisma/seed-data/verses.json).
// The verses are provided by the user. Nothing here, or in the seed, writes scripture.

export const VERSE_REFERENCE_MAX = 80;
export const VERSE_TEXT_MAX = 1000;

const verseSchema = z.object({
  reference: z.string().trim().min(1).max(VERSE_REFERENCE_MAX),
  text: z.string().trim().min(1).max(VERSE_TEXT_MAX),
});

const languageSchema = z
  .object({
    language: z.string().regex(/^[a-z]{2,3}$/, "must be a language code like en or vi"),
    verses: z.array(verseSchema).min(1, "must list at least one verse"),
  })
  .superRefine((entry, ctx) => {
    const seen = new Set<string>();
    entry.verses.forEach((verse, index) => {
      if (seen.has(verse.reference)) {
        ctx.addIssue({
          code: "custom",
          path: ["verses", index, "reference"],
          message: `duplicate reference "${verse.reference}"`,
        });
      }
      seen.add(verse.reference);
    });
  });

const fileSchema = z
  .array(languageSchema)
  .min(1, "must list at least one language")
  .superRefine((entries, ctx) => {
    const seen = new Set<string>();
    entries.forEach((entry, index) => {
      if (seen.has(entry.language)) {
        ctx.addIssue({
          code: "custom",
          path: [index, "language"],
          message: `language "${entry.language}" is listed twice`,
        });
      }
      seen.add(entry.language);
    });
  });

export interface VerseRow {
  language: string;
  position: number;
  reference: string;
  text: string;
}

export type VerseParseResult = { ok: true; rows: VerseRow[] } | { ok: false; error: string };

/** Parses the file's text. Never throws: bad JSON or a bad shape gives `{ ok: false, error }`. */
export function parseVerseFile(source: string): VerseParseResult {
  let json: unknown;
  try {
    json = JSON.parse(source);
  } catch {
    return { ok: false, error: "the verse file is not valid JSON" };
  }
  const parsed = fileSchema.safeParse(json);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const where = issue && issue.path.length > 0 ? issue.path.join(".") : "(root)";
    return { ok: false, error: `invalid verse file at ${where}: ${issue?.message ?? "bad data"}` };
  }
  const rows: VerseRow[] = parsed.data.flatMap((entry) =>
    entry.verses.map((verse, position) => ({
      language: entry.language,
      position,
      reference: verse.reference,
      text: verse.text,
    })),
  );
  return { ok: true, rows };
}

/**
 * Obviously fake rows for development, used only when no real file exists and NODE_ENV is not
 * production. They must never reach a production database.
 */
export function placeholderVerseRows(): VerseRow[] {
  return Array.from({ length: 3 }, (_, position) => ({
    language: "en",
    position,
    reference: `TEST 0:${position + 1}`,
    text: "Placeholder for development. Not scripture.",
  }));
}
