import { Router, type NextFunction, type Request, type Response } from "express";
import {
  API_ERROR_CODE,
  PRAYER_REQUESTS_PATH,
  PRAYER_WRITES_PER_MINUTE_PER_IP,
  listPrayerRequestsQuerySchema,
  postPrayerRequestSchema,
  prayerRequestIdSchema,
  type ApiErrorCode,
} from "@church/shared";
import type { IdentityService } from "../services/identity";
import type { PrayerFailure, PrayerService } from "../services/prayerService";
import { createRateLimiter } from "../services/rateLimiter";
import { requireUser } from "./requireUser";

interface Options {
  identity: IdentityService;
  service: PrayerService;
  now?: () => number;
}

interface Failure {
  status: number;
  code: ApiErrorCode;
  message: string;
}

// Fixed friendly text. Never user input.
const FAILURES: Record<PrayerFailure, Failure> = {
  too_soon: {
    status: 429,
    code: API_ERROR_CODE.rateLimited,
    message: "You posted a moment ago. Please wait a little before posting again.",
  },
  daily_limit: {
    status: 429,
    code: API_ERROR_CODE.rateLimited,
    message: "You have reached today's limit for prayer requests. Please try again tomorrow.",
  },
  too_fast: {
    status: 429,
    code: API_ERROR_CODE.rateLimited,
    message: "Too many requests. Try again soon.",
  },
  not_found: {
    status: 404,
    code: API_ERROR_CODE.notFound,
    message: "That prayer request isn't there any more.",
  },
  own_request: {
    status: 409,
    code: API_ERROR_CODE.ownRequest,
    message: "You can't pray for your own request here.",
  },
  bad_cursor: {
    status: 400,
    code: API_ERROR_CODE.validationError,
    message: "That request wasn't understood.",
  },
  unavailable: {
    status: 503,
    code: API_ERROR_CODE.unavailable,
    message: "The prayer wall isn't available right now. Please try again later.",
  },
};

function sendError(res: Response, failure: Failure) {
  res.status(failure.status).json({ error: { code: failure.code, message: failure.message } });
}

const invalid = () => ({
  status: 400,
  code: API_ERROR_CODE.validationError,
  message: "That request wasn't understood.",
});

/**
 * The four prayer wall routes (Spec 26). Each one rate limits, authenticates, validates, then
 * calls the service. Routes hold no rules and never log request text.
 */
export function createPrayerWallRouter({ identity, service, now = Date.now }: Options) {
  const router = Router();
  const auth = requireUser({ identity });
  const ipLimiter = createRateLimiter({
    limitPerSecond: PRAYER_WRITES_PER_MINUTE_PER_IP / 60,
    burst: PRAYER_WRITES_PER_MINUTE_PER_IP,
    now,
  });

  // Per IP, over all write routes, before anything else runs.
  function limitWrites(req: Request, res: Response, next: NextFunction) {
    if (!ipLimiter.allow(req.ip ?? "unknown")) {
      sendError(res, {
        status: 429,
        code: API_ERROR_CODE.rateLimited,
        message: "Too many requests. Try again soon.",
      });
      return;
    }
    next();
  }

  router.get(PRAYER_REQUESTS_PATH, auth, async (req, res) => {
    const query = listPrayerRequestsQuerySchema.safeParse(req.query);
    if (!query.success) return sendError(res, invalid());
    const result = await service.list({ guestId: req.guestId!, ...query.data });
    if (!result.ok) return sendError(res, FAILURES[result.reason]);
    res.status(200).json({ data: result.value });
  });

  router.post(PRAYER_REQUESTS_PATH, limitWrites, auth, async (req, res) => {
    const body = postPrayerRequestSchema.safeParse(req.body);
    if (!body.success) return sendError(res, invalid());
    const result = await service.post({ guestId: req.guestId!, text: body.data.text });
    if (!result.ok) return sendError(res, FAILURES[result.reason]);
    res.status(200).json({ data: result.value });
  });

  router.post(`${PRAYER_REQUESTS_PATH}/:id/pray`, limitWrites, auth, async (req, res) => {
    const id = prayerRequestIdSchema.safeParse(req.params.id);
    if (!id.success) return sendError(res, invalid());
    const result = await service.pray({ guestId: req.guestId!, requestId: id.data });
    if (!result.ok) return sendError(res, FAILURES[result.reason]);
    res.status(200).json({ data: result.value });
  });

  router.delete(`${PRAYER_REQUESTS_PATH}/:id`, limitWrites, auth, async (req, res) => {
    const id = prayerRequestIdSchema.safeParse(req.params.id);
    if (!id.success) return sendError(res, invalid());
    const result = await service.delete({ guestId: req.guestId!, requestId: id.data });
    if (!result.ok) return sendError(res, FAILURES[result.reason]);
    res.status(200).json({ data: { deleted: true } });
  });

  return router;
}
