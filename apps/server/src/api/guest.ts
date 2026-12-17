import { Router } from "express";
import { API_ERROR_CODE, GUEST_PATH, GUEST_TOKEN_REQUESTS_PER_MINUTE } from "@church/shared";
import { createRateLimiter } from "../services/rateLimiter";
import { issueGuestToken } from "../services/guestToken";

interface Options {
  secret: string;
  now?: () => number;
}

export function createGuestRouter({ secret, now = Date.now }: Options) {
  const limiter = createRateLimiter({
    limitPerSecond: GUEST_TOKEN_REQUESTS_PER_MINUTE / 60,
    burst: GUEST_TOKEN_REQUESTS_PER_MINUTE,
    now,
  });
  const router = Router();

  router.post(GUEST_PATH, (req, res) => {
    if (!limiter.allow(req.ip ?? "unknown")) {
      res.status(429).json({
        error: { code: API_ERROR_CODE.rateLimited, message: "Too many requests. Try again soon." },
      });
      return;
    }
    res.status(200).json({ data: issueGuestToken(secret, now()) });
  });

  return router;
}
