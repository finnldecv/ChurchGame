import { config } from "../config";
import { createCandleService } from "./candleService";
import { createPrismaCandleStore } from "./candleStore";
import { moderation } from "./moderation";
import { deriveUserKey } from "./userKey";
import { users } from "./users";

/** The app-wide candle registry, writing to PostgreSQL. Tests give a room their own. */
export const candles = createCandleService({
  store: createPrismaCandleStore(),
  filterText: moderation.filterText,
  deriveKey: (guestId) => deriveUserKey(guestId, config.GUEST_TOKEN_SECRET),
  ensureUser: users.ensureUser,
});
