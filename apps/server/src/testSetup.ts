// Test only, run before each server test file (vitest.config.ts). Tests never use the development
// database (Spec 56): the only database a test sees is the one named by TEST_DATABASE_URL, which
// comes from the process environment, never from `.env`.

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

if (process.env.CI && !testDatabaseUrl) {
  throw new Error("TEST_DATABASE_URL must be set in CI, or the database tests would be skipped");
}

// Empty, not deleted: dotenv does not overwrite a variable that exists, and config.ts reads "" as
// not set.
process.env.DATABASE_URL = testDatabaseUrl ?? "";
