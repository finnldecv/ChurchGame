import type { NextFunction, Request, RequestHandler, Response } from "express";
import { API_ERROR_CODE, type ApiErrorCode } from "@church/shared";
import type { IdentityService } from "../services/identity";

declare module "express-serve-static-core" {
  interface Request {
    /** Set by `requireUser`: the `User.id`, which is also the guest id. */
    guestId?: string;
    /** Set by `requireUser`: signed in, not a guest. */
    isAccount?: boolean;
  }
}

const BEARER = /^Bearer ([^\s]+)$/;

export function bearerToken(req: Request): string | undefined {
  return BEARER.exec(req.get("authorization") ?? "")?.[1];
}

function refuse(res: Response, status: number, code: ApiErrorCode, message: string) {
  res.status(status).json({ error: { code, message } });
}

/**
 * Reads `Authorization: Bearer <guest or session token>`, resolves it with the same service the
 * room uses and sets `req.guestId` and `req.isAccount`. A missing, malformed, forged or expired token is
 * `401 UNAUTHORIZED`. A banned player may read, but every write is `403 FORBIDDEN`.
 */
export function requireUser({ identity }: { identity: IdentityService }): RequestHandler {
  return async (req: Request, res: Response, next: NextFunction) => {
    const result = await identity.resolve(bearerToken(req));
    if (!result.ok) {
      if (result.reason === "account_unavailable") {
        return refuse(res, 503, API_ERROR_CODE.unavailable, "Accounts aren't available right now.");
      }
      return refuse(res, 401, API_ERROR_CODE.unauthorized, "Please sign in again.");
    }
    if (result.banned && req.method !== "GET") {
      return refuse(res, 403, API_ERROR_CODE.forbidden, "This account can't post right now.");
    }
    req.guestId = result.userId;
    req.isAccount = result.isAccount;
    next();
  };
}
