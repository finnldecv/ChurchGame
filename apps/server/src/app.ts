import cors from "cors";
import express from "express";
import { HEALTH_PATH } from "@church/shared";
import { createGuestRouter } from "./api/guest";
import { config } from "./config";

export function createApp() {
  const app = express();
  app.use(cors({ origin: config.CLIENT_ORIGIN }));
  app.use(express.json());

  app.get(HEALTH_PATH, (_req, res) => {
    res.status(200).json({ data: { status: "ok" } });
  });

  app.use(createGuestRouter({ secret: config.GUEST_TOKEN_SECRET }));

  app.use((_req, res) => {
    res.status(404).json({ error: { code: "NOT_FOUND", message: "Route not found" } });
  });

  return app;
}
