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

  /**
   * Runs before onJoin. The result is read back as `client.auth`. `guestId` is never synced;
   * `name` is the normalized, validated display name (the client's raw copy is never used).
   */
  override onAuth(_client: Client, options: unknown): { guestId: string; name: string } {
    const parsed = joinOptionsSchema.safeParse(options);
    if (!parsed.success) throw new ServerError(401, INVALID_TOKEN_MESSAGE);
    const guest = verifyGuestToken(parsed.data.token, config.GUEST_TOKEN_SECRET);
    if (!guest) throw new ServerError(401, INVALID_TOKEN_MESSAGE);
    // TODO(phase-6): reject banned users here once the User table (bannedUntil) exists.
    return { guestId: guest.guestId, name: parsed.data.name };
  }

  override onCreate() {
    this.state = new ChurchState();
    console.info(`room created ${this.roomId}`);
  }

  override onJoin(client: Client, _options: unknown, auth: { guestId: string; name: string }) {
    const player = new Player();
    player.id = client.sessionId;
    player.name = auth.name;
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
