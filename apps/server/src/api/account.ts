import { Router, type Response } from "express";
import {
  ACCOUNT_LINKS_PER_MINUTE_PER_IP,
  ACCOUNT_LINK_PATH,
  API_ERROR_CODE,
  accountLinkRequestSchema,
  type ApiErrorCode,
} from "@church/shared";
import { verifyGuestToken } from "../services/guestToken";
import type { VerifyAccountToken } from "../services/identity";
import { createRateLimiter } from "../services/rateLimiter";
import type { UserService } from "../services/userService";
import { bearerToken } from "./requireUser";

interface Options {
  /** The guest token secret. */
  secret: string;
  users: UserService;
  verifyAccountToken?: VerifyAccountToken;
  now?: () => number;
}

function refuse(res: Response, status: number, code: ApiErrorCode, message: string) {
  res.status(status).json({ error: { code, message } });
}

/**
 * `POST /api/account/link` (Spec 49): called after sign-up or sign-in. Upgrades this device's
 * guest in place, or answers the account that already exists. Never logs a token.
 */
export function createAccountRouter({
  secret,
  users,
  verifyAccountToken,
  now = Date.now,
}: Options) {
  const router = Router();
  const limiter = createRateLimiter({
    limitPerSecond: ACCOUNT_LINKS_PER_MINUTE_PER_IP / 60,
    burst: ACCOUNT_LINKS_PER_MINUTE_PER_IP,
    now,
  });
  const unavailable = (res: Response) =>
    refuse(res, 503, API_ERROR_CODE.unavailable, "Accounts aren't available right now.");

  router.post(ACCOUNT_LINK_PATH, async (req, res) => {
    if (!limiter.allow(req.ip ?? "unknown")) {
      return refuse(res, 429, API_ERROR_CODE.rateLimited, "Too many requests. Try again soon.");
    }
    if (!verifyAccountToken || !users.available()) return unavailable(res);
    const token = bearerToken(req);
    const authId = token ? await verifyAccountToken(token) : null;
    if (!authId) return refuse(res, 401, API_ERROR_CODE.unauthorized, "Please sign in again.");
    const body = accountLinkRequestSchema.safeParse(req.body ?? {});
    if (!body.success) {
      return refuse(res, 400, API_ERROR_CODE.validationError, "That request wasn't understood.");
    }
    const guest = verifyGuestToken(body.data.guestToken, secret, now());
    try {
      const result = await users.link({ authId, guestId: guest?.guestId });
      if (!result.ok) {
        return refuse(res, 403, API_ERROR_CODE.forbidden, "This account can't be used right now.");
      }
      res.status(200).json({ data: { userId: result.userId } });
    } catch (error) {
      console.error(`account link failed (${error instanceof Error ? error.name : "error"})`);
      unavailable(res);
    }
  });

  return router;
}
