import { config } from "../config";
import { createFriendService } from "./friendService";
import { createPrismaFriendStore } from "./friendStore";
import { createPresenceService } from "./presenceService";

/** The app-wide presence: one server process. */
export const presence = createPresenceService();

/** The app-wide friends, in PostgreSQL. Tests give their own. */
export const friends = createFriendService({
  store: createPrismaFriendStore(),
  presence,
  secret: config.GUEST_TOKEN_SECRET,
});
