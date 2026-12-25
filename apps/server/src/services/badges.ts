import { createBadgeService } from "./badgeService";
import { createPrismaProgressStore } from "./progressStore";

/** The app-wide visits and badges, in PostgreSQL. Tests give their own. */
export const badges = createBadgeService({ store: createPrismaProgressStore() });
