import { createServer } from "node:http";
import { Server } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { ROOM_NAME } from "@church/shared";
import { createApp } from "./app";
import { config } from "./config";
import { checkDatabase, closeDb } from "./services/db";
import { ChurchRoom } from "./rooms/ChurchRoom";

const httpServer = createServer(createApp());
const gameServer = new Server({ transport: new WebSocketTransport({ server: httpServer }) });

gameServer.define(ROOM_NAME, ChurchRoom);

await gameServer.listen(config.PORT);
console.info(`server listening on :${config.PORT}`);
void checkDatabase();

async function shutdown() {
  await gameServer.gracefullyShutdown();
  await closeDb();
}

process.on("SIGINT", () => void shutdown());
process.on("SIGTERM", () => void shutdown());
