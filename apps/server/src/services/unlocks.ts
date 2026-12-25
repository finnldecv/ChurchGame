import { createPrismaProfileStore } from "./profileStore";
import { createPrismaProgressStore } from "./progressStore";
import { createUnlockService } from "./unlockService";

/** The app-wide unlocks, in PostgreSQL. Tests give their own. */
export const unlocks = createUnlockService({
  progress: createPrismaProgressStore(),
  profiles: createPrismaProfileStore(),
});
