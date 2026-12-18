// Idempotent seed for the daily-verse table (Spec 24). Run: npm run db:seed -w @church/server
//
// The verses come from the user in prisma/seed-data/verses.json (or the file named by
// SEED_VERSES_FILE). Without that file, development gets obviously fake placeholder rows;
// NODE_ENV=production without a real file fails. It upserts on (language, position) and
// removes nothing. It logs counts only, never verse text.
import "dotenv/config";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { parseVerseFile, placeholderVerseRows, type VerseRow } from "../src/services/seedVerses";

function fail(message: string): never {
  console.error(`seed failed: ${message}`);
  process.exit(1);
}

function loadRows(): VerseRow[] {
  const path = resolve(process.env.SEED_VERSES_FILE || "prisma/seed-data/verses.json");
  if (!existsSync(path)) {
    if (process.env.NODE_ENV === "production") {
      fail(
        `no verse file at ${path}. Production needs the real verses.json; placeholders are never used.`,
      );
    }
    console.warn("no verse file found: seeding development placeholder verses (not scripture)");
    return placeholderVerseRows();
  }
  const parsed = parseVerseFile(readFileSync(path, "utf8"));
  if (!parsed.ok) fail(`${parsed.error} (${path})`);
  return parsed.rows;
}

async function main(): Promise<void> {
  const url = process.env.DATABASE_URL;
  if (!url) fail("DATABASE_URL is not set");
  const rows = loadRows();
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  try {
    // One transaction: a failure writes nothing.
    await db.$transaction(
      rows.map((row) =>
        db.dailyVerse.upsert({
          where: { language_position: { language: row.language, position: row.position } },
          update: { reference: row.reference, text: row.text },
          create: row,
        }),
      ),
    );
    const total = await db.dailyVerse.count();
    console.info(`seeded ${rows.length} verses (${total} in the table)`);
  } finally {
    await db.$disconnect();
  }
}

main().catch((error: unknown) => {
  fail(error instanceof Error ? error.name : "unexpected error");
});
