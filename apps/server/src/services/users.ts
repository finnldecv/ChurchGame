import { config } from "../config";
import { createClerkVerifier } from "./clerk";
import { createIdentityService } from "./identity";
import { createUserService } from "./userService";
import { createPrismaUserStore } from "./userStore";

/** The app-wide users, in PostgreSQL. Tests give their own. */
export const users = createUserService({ store: createPrismaUserStore() });

export const verifyAccountToken = createClerkVerifier(config.CLERK_SECRET_KEY, [
  config.CLIENT_ORIGIN,
]);

/** The one place that decides who a token belongs to, for the room and the REST API. */
export const identity = createIdentityService({
  secret: config.GUEST_TOKEN_SECRET,
  users,
  verifyAccountToken,
});
