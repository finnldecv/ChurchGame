import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import { API_ERROR_CODE, HEALTH_PATH } from "@church/shared";
import { createAccountRouter } from "./api/account";
import { createFriendsRouter } from "./api/friends";
import { createGuestRouter } from "./api/guest";
import { createPrayerWallRouter } from "./api/prayerWall";
import { createProfileRouter } from "./api/profile";
import { createVerseRouter } from "./api/verse";
import { config } from "./config";
import { friends } from "./services/friends";
import { prayerWall } from "./services/prayerWall";
import { profiles } from "./services/profiles";
import { badges } from "./services/badges";
import { unlocks } from "./services/unlocks";
import { identity, users, verifyAccountToken } from "./services/users";
import { verses } from "./services/verses";

export function createApp({ trustProxyHops = config.TRUST_PROXY_HOPS } = {}) {
  const app = express();
  app.set("trust proxy", trustProxyHops);
  app.use(cors({ origin: config.CLIENT_ORIGIN }));
  app.use(express.json());

  app.get(HEALTH_PATH, (_req, res) => {
    res.status(200).json({ data: { status: "ok" } });
  });

  app.use(createGuestRouter({ secret: config.GUEST_TOKEN_SECRET }));
  app.use(createAccountRouter({ secret: config.GUEST_TOKEN_SECRET, users, verifyAccountToken }));
  app.use(createPrayerWallRouter({ identity, service: prayerWall }));
  app.use(createVerseRouter({ service: verses }));
  app.use(createProfileRouter({ identity, service: profiles, progress: badges, unlocks }));
  app.use(createFriendsRouter({ identity, service: friends }));

  app.use((_req, res) => {
    res.status(404).json({ error: { code: "NOT_FOUND", message: "Route not found" } });
  });

  // Keeps every failure in the `{ error }` shape: a malformed or oversized JSON body, or a bug.
  // Express recognises an error handler by its four parameters, so `_next` must stay.
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const status = (error as { status?: unknown } | null)?.status;
    if (status === 400 || status === 413) {
      res.status(400).json({
        error: { code: API_ERROR_CODE.validationError, message: "That request wasn't understood." },
      });
      return;
    }
    console.error(`request failed (${error instanceof Error ? error.name : "error"})`);
    res.status(500).json({ error: { code: "INTERNAL", message: "Something went wrong." } });
  });

  return app;
}
