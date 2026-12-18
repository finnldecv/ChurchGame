import { Router } from "express";
import {
  API_ERROR_CODE,
  VERSE_PATH,
  VERSE_REQUESTS_PER_MINUTE_PER_IP,
  verseQuerySchema,
  type ApiErrorCode,
} from "@church/shared";
import { createRateLimiter } from "../services/rateLimiter";
import type { VerseFailure, VerseService } from "../services/verseService";

interface Options {
  service: VerseService;
  now?: () => number;
}

// Fixed friendly text. Never user input.
const FAILURES: Record<VerseFailure, { status: number; code: ApiErrorCode; message: string }> = {
  not_found: {
    status: 404,
    code: API_ERROR_CODE.notFound,
    message: "There is no verse for today.",
  },
  unavailable: {
    status: 503,
    code: API_ERROR_CODE.unavailable,
    message: "Today's verse isn't available right now.",
  },
};

/**
 * `GET /api/verse/today` (Spec 27). Public and read-only, so no sign-in. It rate limits per IP,
 * validates the query, then asks the service. It never logs verse text.
 */
export function createVerseRouter({ service, now = Date.now }: Options) {
  const router = Router();
  const limiter = createRateLimiter({
    limitPerSecond: VERSE_REQUESTS_PER_MINUTE_PER_IP / 60,
    burst: VERSE_REQUESTS_PER_MINUTE_PER_IP,
    now,
  });

  router.get(VERSE_PATH, async (req, res) => {
    if (!limiter.allow(req.ip ?? "unknown")) {
      res.status(429).json({
        error: { code: API_ERROR_CODE.rateLimited, message: "Too many requests. Try again soon." },
      });
      return;
    }
    const query = verseQuerySchema.safeParse(req.query);
    if (!query.success) {
      res.status(400).json({
        error: {
          code: API_ERROR_CODE.validationError,
          message: "That request wasn't understood.",
        },
      });
      return;
    }
    const result = await service.today(query.data.language);
    if (!result.ok) {
      const failure = FAILURES[result.reason];
      res.status(failure.status).json({ error: { code: failure.code, message: failure.message } });
      return;
    }
    res.status(200).json({ data: result.value });
  });

  return router;
}
