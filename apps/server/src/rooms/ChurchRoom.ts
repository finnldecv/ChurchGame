import { Room, type Client } from "@colyseus/core";
import { MAX_PLAYERS_PER_ROOM } from "@church/shared";
import { ChurchState } from "./schema/ChurchState";

export class ChurchRoom extends Room<{ state: ChurchState }> {
  override maxClients = MAX_PLAYERS_PER_ROOM;

  // TODO(phase-2): onAuth with guest token

  override onCreate() {
    this.state = new ChurchState();
    console.info(`room created ${this.roomId}`);
  }

  override onJoin(client: Client) {
    console.info(`client joined ${client.sessionId} (${this.clients.length}/${this.maxClients})`);
  }

  override onLeave(client: Client) {
    console.info(`client left ${client.sessionId}`);
  }

  override onDispose() {
    console.info(`room disposed ${this.roomId}`);
  }
}
