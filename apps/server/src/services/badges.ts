import { createBadgeService } from "./badgeService";
import { createPrismaProgressStore } from "./progressStore";
import { unlocks } from "./unlocks";

/** The app-wide visits and badges, in PostgreSQL. Tests give their own. */
export const badges = createBadgeService({
  store: createPrismaProgressStore(),
  grant: unlocks.grant,
});
