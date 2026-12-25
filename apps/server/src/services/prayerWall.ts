import { moderation } from "./moderation";
import { createPrayerService } from "./prayerService";
import { createPrismaPrayerStore } from "./prayerStore";
import { users } from "./users";

/** The app-wide prayer wall, writing to PostgreSQL. Route tests give the router their own. */
export const prayerWall = createPrayerService({
  store: createPrismaPrayerStore(),
  filterText: moderation.filterText,
  ensureUser: users.ensureUser,
});
