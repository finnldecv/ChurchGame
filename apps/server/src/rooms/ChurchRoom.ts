import { Room, ServerError, type Client } from "@colyseus/core";
import {
  INVALID_TOKEN_MESSAGE,
  MAX_PLAYERS_PER_ROOM,
  MESSAGE,
  MOVE_MESSAGES_PER_SECOND_LIMIT,
  joinOptionsSchema,
  moveMessageSchema,
  spawnPositionFor,
  type PositionCorrection,
} from "@church/shared";
import { config } from "../config";
import { verifyGuestToken } from "../services/guestToken";
import { validateMove } from "../services/movementValidator";
import { createRateLimiter } from "../services/rateLimiter";
import { ChurchState } from "./schema/ChurchState";
import { Player } from "./schema/Player";

/** Last accepted pose of a client and when it was accepted (server clock, ms). */
interface AcceptedPose extends PositionCorrection {
  at: number;
}

export class ChurchRoom extends Room<{ state: ChurchState }> {
  override maxClients = MAX_PLAYERS_PER_ROOM;

  private readonly accepted = new Map<string, AcceptedPose>();
  private readonly moveLimiter = createRateLimiter({
    limitPerSecond: MOVE_MESSAGES_PER_SECOND_LIMIT,
  });
  // At most one rejection log line per client per second.
  private readonly rejectionLogLimiter = createRateLimiter({ limitPerSecond: 1 });
  private readonly rejections = new Map<string, number>();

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
    this.onMessage(MESSAGE.move, (client, payload: unknown) => this.handleMove(client, payload));
    console.info(`room created ${this.roomId}`);
  }

  /** validate payload → rate limit → validator → state. Rejections get a correction. */
  private handleMove(client: Client, payload: unknown) {
    const parsed = moveMessageSchema.safeParse(payload);
    if (!parsed.success) return;
    // Over the limit: drop silently. Replying to spam would amplify it.
    if (!this.moveLimiter.allow(client.sessionId)) return;
    const player = this.state.players.get(client.sessionId);
    const last = this.accepted.get(client.sessionId);
    if (!player || !last) return;

    const now = Date.now();
    const move = parsed.data;
    const result = validateMove(last, move, (now - last.at) / 1000, { teleport: move.teleport });
    if (result.ok) {
      player.x = move.x;
      player.y = move.y;
      player.z = move.z;
      player.rotY = move.rotY;
      player.anim = move.anim;
      this.accepted.set(client.sessionId, {
        x: move.x,
        y: move.y,
        z: move.z,
        rotY: move.rotY,
        at: now,
      });
      return;
    }
    // Sent too soon after the previous one: ignore it, the next message carries the latest pose.
    if (result.reason === "too_soon") return;

    const count = (this.rejections.get(client.sessionId) ?? 0) + 1;
    this.rejections.set(client.sessionId, count);
    if (this.rejectionLogLimiter.allow(client.sessionId)) {
      console.warn(`move rejected (${result.reason}) ${client.sessionId}, ${count} so far`);
    }
    const correction: PositionCorrection = { x: last.x, y: last.y, z: last.z, rotY: last.rotY };
    client.send(MESSAGE.positionCorrection, correction);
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
    this.accepted.set(client.sessionId, {
      x: spawn.x,
      y: spawn.y,
      z: spawn.z,
      rotY: 0,
      at: Date.now(),
    });
    console.info(`client joined ${client.sessionId} (${this.clients.length}/${this.maxClients})`);
  }

  override onLeave(client: Client) {
    this.state.players.delete(client.sessionId);
    this.accepted.delete(client.sessionId);
    this.rejections.delete(client.sessionId);
    this.moveLimiter.forget(client.sessionId);
    this.rejectionLogLimiter.forget(client.sessionId);
    console.info(`client left ${client.sessionId}`);
  }

  override onDispose() {
    console.info(`room disposed ${this.roomId}`);
  }
}
