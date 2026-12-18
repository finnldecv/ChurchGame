import { createVerseService } from "./verseService";
import { createPrismaVerseStore } from "./verseStore";

/** The app-wide daily verse service, reading PostgreSQL. Route tests give the router their own. */
export const verses = createVerseService({ store: createPrismaVerseStore() });
