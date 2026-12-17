import { Room, type Client } from "@colyseus/core";
import { MAX_PLAYERS_PER_ROOM, spawnPositionFor } from "@church/shared";
import { ChurchState } from "./schema/ChurchState";
import { Player } from "./schema/Player";

export class ChurchRoom extends Room<{ state: ChurchState }> {
  override maxClients = MAX_PLAYERS_PER_ROOM;

  // TODO(phase-2): onAuth with guest token

  override onCreate() {
    this.state = new ChurchState();
    console.info(`room created ${this.roomId}`);
  }

  override onJoin(client: Client) {
    const player = new Player();
    player.id = client.sessionId;
    player.name = "Guest"; // replaced by the real name in Spec 11
    const spawn = spawnPositionFor(this.state.players.size);
    player.x = spawn.x;
    player.y = spawn.y;
    player.z = spawn.z;
    player.anim = "idle";
    this.state.players.set(client.sessionId, player);
    console.info(`client joined ${client.sessionId} (${this.clients.length}/${this.maxClients})`);
  }

  override onLeave(client: Client) {
    this.state.players.delete(client.sessionId);
    console.info(`client left ${client.sessionId}`);
  }

  override onDispose() {
    console.info(`room disposed ${this.roomId}`);
  }
}
