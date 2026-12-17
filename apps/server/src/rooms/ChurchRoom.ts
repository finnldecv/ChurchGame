import { Room, ServerError, type Client } from "@colyseus/core";
import {
  INVALID_TOKEN_MESSAGE,
  MAX_PLAYERS_PER_ROOM,
  joinOptionsSchema,
  spawnPositionFor,
} from "@church/shared";
import { config } from "../config";
import { verifyGuestToken } from "../services/guestToken";
import { ChurchState } from "./schema/ChurchState";
import { Player } from "./schema/Player";

export class ChurchRoom extends Room<{ state: ChurchState }> {
  override maxClients = MAX_PLAYERS_PER_ROOM;

  /** Runs before onJoin. The returned `guestId` is read back as `client.auth` and never synced. */
  override onAuth(_client: Client, options: unknown): { guestId: string } {
    const parsed = joinOptionsSchema.safeParse(options);
    const guest = parsed.success
      ? verifyGuestToken(parsed.data.token, config.GUEST_TOKEN_SECRET)
      : null;
    if (!guest) throw new ServerError(401, INVALID_TOKEN_MESSAGE);
    // TODO(phase-6): reject banned users here once the User table (bannedUntil) exists.
    return guest;
  }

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
