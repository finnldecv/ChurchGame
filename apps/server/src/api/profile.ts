import { Router, type NextFunction, type Request, type Response } from "express";
import {
  API_ERROR_CODE,
  PROFILE_PATH,
  PROFILE_READS_PER_MINUTE_PER_IP,
  type ApiErrorCode,
} from "@church/shared";
import type { BadgeService } from "../services/badgeService";
import type { IdentityService } from "../services/identity";
import type { ProfileService } from "../services/profileService";
import { createRateLimiter } from "../services/rateLimiter";
import type { UnlockService } from "../services/unlockService";
import { requireUser } from "./requireUser";

interface Options {
  identity: IdentityService;
  service: Pick<ProfileService, "read">;
  /** The streak and badges shown with the profile (Spec 51). */
  progress: Pick<BadgeService, "read">;
  /** Grants what the badges unlock, so a reward added later is listed too (Spec 52). */
  unlocks: Pick<UnlockService, "grant">;
  now?: () => number;
}

function refuse(res: Response, status: number, code: ApiErrorCode, message: string) {
  res.status(status).json({ error: { code, message } });
}

/**
 * `GET /api/profile` (Spec 50): the caller's own profile. There is no parameter and no write route:
 * the room saves the profile when it accepts a join.
 */
export function createProfileRouter({
  identity,
  service,
  progress,
  unlocks,
  now = Date.now,
}: Options) {
  const router = Router();
  const limiter = createRateLimiter({
    limitPerSecond: PROFILE_READS_PER_MINUTE_PER_IP / 60,
    burst: PROFILE_READS_PER_MINUTE_PER_IP,
    now,
  });
  const unavailable = (res: Response) =>
    refuse(res, 503, API_ERROR_CODE.unavailable, "Your profile isn't available right now.");

  function limit(req: Request, res: Response, next: NextFunction) {
    if (!limiter.allow(req.ip ?? "unknown")) {
      return refuse(res, 429, API_ERROR_CODE.rateLimited, "Too many requests. Try again soon.");
    }
    next();
  }

  router.get(PROFILE_PATH, limit, requireUser({ identity }), async (req, res) => {
    try {
      const [profile, earned, unlockedItems] = await Promise.all([
        service.read(req.guestId!),
        progress.read(req.guestId!),
        unlocks.grant(req.guestId!),
      ]);
      if (!profile || !earned) return unavailable(res);
      res.status(200).json({
        data: { ...profile, ...earned, unlockedItems, isAccount: req.isAccount === true },
      });
    } catch (error) {
      console.error(`profile read failed (${error instanceof Error ? error.name : "error"})`);
      unavailable(res);
    }
  });

  return router;
}
