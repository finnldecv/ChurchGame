import type { NextFunction, Request, RequestHandler, Response } from "express";
import { API_ERROR_CODE } from "@church/shared";
import { verifyGuestToken } from "../services/guestToken";

declare module "express-serve-static-core" {
  interface Request {
    /** Set by `requireGuest` from a verified guest token. */
    guestId?: string;
  }
}

interface Options {
  secret: string;
  now?: () => number;
}

const BEARER = /^Bearer ([^\s]+)$/;

/**
 * Reads `Authorization: Bearer <guest token>`, verifies it with the same verifier the room uses
 * and sets `req.guestId`. A missing, malformed, forged or expired token is `401 UNAUTHORIZED`.
 * A guest has no database row, so there is nothing else to look up.
 */
export function requireGuest({ secret, now = Date.now }: Options): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    const match = BEARER.exec(req.get("authorization") ?? "");
    const verified = match ? verifyGuestToken(match[1], secret, now()) : null;
    if (!verified) {
      res.status(401).json({
        error: { code: API_ERROR_CODE.unauthorized, message: "Please sign in again." },
      });
      return;
    }
    // TODO(phase-6): refuse banned guests and accounts here.
    req.guestId = verified.guestId;
    next();
  };
}
