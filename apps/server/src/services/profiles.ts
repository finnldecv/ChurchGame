import { createProfileService } from "./profileService";
import { createPrismaProfileStore } from "./profileStore";

/** The app-wide profiles, in PostgreSQL. Tests give their own. */
export const profiles = createProfileService({ store: createPrismaProfileStore() });
