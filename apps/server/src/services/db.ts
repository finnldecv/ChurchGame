import { config } from "../config";
import type { PrismaClient } from "../generated/prisma/client";

// One lazily created Prisma client. The client code is imported on first use, so a server (or a
// test) without DATABASE_URL never loads it. Nothing here is imported by the client bundle.

let client: Promise<PrismaClient> | undefined;

/** True when a database URL is configured (it may still be unreachable). */
export function databaseConfigured(): boolean {
  return Boolean(config.DATABASE_URL);
}

async function createClient(url: string): Promise<PrismaClient> {
  const [{ PrismaClient }, { PrismaPg }] = await Promise.all([
    import("../generated/prisma/client"),
    import("@prisma/adapter-pg"),
  ]);
  const adapter = new PrismaPg(
    { connectionString: url },
    {
      // An idle connection dropping must never crash the server. The next query reconnects.
      onPoolError: (error) => console.warn(`database pool error (${error.name})`),
      onConnectionError: (error) => console.warn(`database connection error (${error.name})`),
    },
  );
  return new PrismaClient({ adapter });
}

/** The shared client, or null when `DATABASE_URL` is not set. */
export function getDb(): Promise<PrismaClient> | null {
  if (!config.DATABASE_URL) return null;
  client ??= createClient(config.DATABASE_URL);
  return client;
}

/**
 * Startup check. Logs one warning when there is no database or it cannot be reached, and one
 * info line when it answers. Never throws: chat and movement do not depend on the database.
 */
export async function checkDatabase(): Promise<boolean> {
  const pending = getDb();
  if (!pending) {
    console.warn("DATABASE_URL is not set: reports are unavailable");
    return false;
  }
  try {
    const db = await pending;
    await db.$queryRaw`SELECT 1`;
    console.info("database connected");
    return true;
  } catch (error) {
    console.warn(
      `database not reachable (${error instanceof Error ? error.name : "error"}): reports are unavailable until it is`,
    );
    return false;
  }
}

/** Closes the connection pool on server shutdown. */
export async function closeDb(): Promise<void> {
  const pending = client;
  client = undefined;
  if (!pending) return;
  try {
    await (await pending).$disconnect();
  } catch {
    // Shutting down anyway.
  }
}
