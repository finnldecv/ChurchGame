import { Router, type NextFunction, type Request, type Response } from "express";
import {
  API_ERROR_CODE,
  FRIENDS_PATH,
  FRIEND_READS_PER_MINUTE_PER_IP,
  FRIEND_WRITES_PER_MINUTE_PER_IP,
  friendshipIdSchema,
  type ApiErrorCode,
} from "@church/shared";
import type { FriendChange, FriendService } from "../services/friendService";
import type { IdentityService } from "../services/identity";
import { createRateLimiter } from "../services/rateLimiter";
import { requireUser } from "./requireUser";

interface Options {
  identity: IdentityService;
  service: Pick<FriendService, "list" | "accept" | "remove" | "hall">;
  now?: () => number;
}

function refuse(res: Response, status: number, code: ApiErrorCode, message: string) {
  res.status(status).json({ error: { code, message } });
}

// Fixed friendly text. Never user input.
function fail(res: Response, reason: Exclude<FriendChange, "ok">) {
  if (reason === "not_found") {
    return refuse(res, 404, API_ERROR_CODE.notFound, "That isn't there any more.");
  }
  if (reason === "limit") {
    return refuse(res, 429, API_ERROR_CODE.rateLimited, "A friends list is full.");
  }
  refuse(res, 503, API_ERROR_CODE.unavailable, "Friends aren't available right now.");
}

/**
 * The friends routes (Spec 53). Each one rate limits, authenticates, refuses a guest, validates and
 * calls the service, which answers `not_found` for anything that is not the caller's. Asking to be
 * friends is not here: it is a room message, because only the room knows who a session is.
 */
export function createFriendsRouter({ identity, service, now = Date.now }: Options) {
  const router = Router();
  const auth = requireUser({ identity });

  function limiter(perMinute: number) {
    const buckets = createRateLimiter({ limitPerSecond: perMinute / 60, burst: perMinute, now });
    return (req: Request, res: Response, next: NextFunction) => {
      if (!buckets.allow(req.ip ?? "unknown")) {
        return refuse(res, 429, API_ERROR_CODE.rateLimited, "Too many requests. Try again soon.");
      }
      next();
    };
  }
  const reads = limiter(FRIEND_READS_PER_MINUTE_PER_IP);
  const writes = limiter(FRIEND_WRITES_PER_MINUTE_PER_IP);

  function members(req: Request, res: Response, next: NextFunction) {
    if (!req.isAccount) {
      return refuse(res, 403, API_ERROR_CODE.forbidden, "Sign in to add friends.");
    }
    next();
  }

  /** The `:id` of a friendship, or null once a 400 has been sent. */
  function friendshipId(req: Request, res: Response): string | null {
    const id = friendshipIdSchema.safeParse(req.params.id);
    if (id.success) return id.data;
    refuse(res, 400, API_ERROR_CODE.validationError, "That request wasn't understood.");
    return null;
  }

  router.get(FRIENDS_PATH, reads, auth, members, async (req, res) => {
    const items = await service.list(req.guestId!);
    if (!items) return fail(res, "unavailable");
    res.status(200).json({ data: { items } });
  });

  router.post(`${FRIENDS_PATH}/:id/accept`, writes, auth, members, async (req, res) => {
    const id = friendshipId(req, res);
    if (id === null) return;
    const outcome = await service.accept(req.guestId!, id);
    if (outcome !== "ok") return fail(res, outcome);
    res.status(200).json({ data: { accepted: true } });
  });

  router.delete(`${FRIENDS_PATH}/:id`, writes, auth, members, async (req, res) => {
    const id = friendshipId(req, res);
    if (id === null) return;
    const outcome = await service.remove(req.guestId!, id);
    if (outcome !== "ok") return fail(res, outcome);
    res.status(200).json({ data: { removed: true } });
  });

  router.post(`${FRIENDS_PATH}/:id/hall`, writes, auth, members, async (req, res) => {
    const id = friendshipId(req, res);
    if (id === null) return;
    const outcome = await service.hall(req.guestId!, id);
    if (!outcome.ok) return fail(res, outcome.reason);
    res.status(200).json({ data: outcome.value });
  });

  return router;
}
