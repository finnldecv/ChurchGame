import { Room, ServerError, matchMaker, type Client, type Delayed } from "@colyseus/core";
import {
  ACCOUNT_UNAVAILABLE_MESSAGE,
  BANNED_MESSAGE,
  BLOCK_LIST_MESSAGES_BURST,
  CANDLE_EXPIRY_CHECK_SECONDS,
  CANDLE_LOAD_TIMEOUT_MS,
  CANDLE_RATE_LIMIT_BURST,
  CANDLE_RATE_LIMIT_PER_SECOND,
  INTERACT_SERVER_SLACK,
  BLOCK_LIST_MESSAGES_PER_SECOND,
  CHAT_REJECTION_REPLY_INTERVAL_MS,
  EMOTE_DURATION_SECONDS,
  EMOTE_RATE_LIMIT_BURST,
  EMOTE_RATE_LIMIT_PER_SECOND,
  DEFAULT_AVATAR,
  INVALID_AVATAR_MESSAGE,
  INVALID_TOKEN_MESSAGE,
  MESSAGE,
  MOVE_MESSAGES_PER_SECOND_LIMIT,
  NAME_NOT_ALLOWED_MESSAGE,
  RECONNECT_GRACE_SECONDS,
  ROOM_NAME,
  SIT_RATE_LIMIT_BURST,
  SIT_RATE_LIMIT_PER_SECOND,
  SPAWN_POINT,
  blockListMessageSchema,
  distanceToInteractable,
  interactableById,
  lightCandleSchema,
  emoteMessageSchema,
  reportMessageSchema,
  CHAT_HISTORY_SIZE,
  REPORT_LIMIT_COUNT,
  REPORT_LIMIT_WINDOW_SECONDS,
  chatMessageRequestSchema,
  joinOptionsSchema,
  moveMessageSchema,
  seatById,
  seatsOfFurniture,
  freeSpawnPosition,
  friendRequestMessageSchema,
  sitMessageSchema,
  standMessageSchema,
  type Avatar,
  type CandleFailure,
  type CandleResult,
  type ChatMessage,
  type EmoteName,
  type FriendRequestResult,
  type HiddenPlayers,
  type ChatRejected,
  type PositionCorrection,
  type ReportResult,
  type SitRejected,
  type SitRejectionReason,
} from "@church/shared";
import { config } from "../config";
import { createBlockLists } from "../services/blockLists";
import { deriveUserKey } from "../services/userKey";
import type { IdentityService } from "../services/identity";
import { identity, users } from "../services/users";
import { profiles } from "../services/profiles";
import type { ProfileService } from "../services/profileService";
import { badges } from "../services/badges";
import type { BadgeService } from "../services/badgeService";
import { unlocks } from "../services/unlocks";
import type { UnlockService } from "../services/unlockService";
import type { UserService } from "../services/userService";
import { deliverChat } from "../services/chatDelivery";
import { nextEmote, shouldCancelOnMove, type Point } from "../services/emoteRules";
import { createChatHistory } from "../services/chatHistory";
import { candles } from "../services/candles";
import type { CandleService } from "../services/candleService";
import { reports } from "../services/reports";
import { friends, presence } from "../services/friends";
import type { FriendService } from "../services/friendService";
import type { PresenceService } from "../services/presenceService";
import type { ReportService } from "../services/reportService";
import { validateMove } from "../services/movementValidator";
import { moderation } from "../services/moderation";
import type { ChatGuard } from "../services/moderation/chatGuard";
import type { FilterText } from "../services/moderation/textFilter";
import { createRateLimiter } from "../services/rateLimiter";
import { assignSeat, shouldReleaseOnMove } from "../services/seatAssignment";
import { createSeatService, type SeatService } from "../services/seatService";
import { Candle } from "./schema/Candle";
import { ChurchState } from "./schema/ChurchState";
import { lowestFreeHall } from "./hallNumber";
import { Player } from "./schema/Player";

/** What `onAuth` hands to `onJoin` (read back as `client.auth`). */
interface AuthData {
  guestId: string;
  name: string;
  avatar: Avatar;
  /** Signed in, not a guest. Only accounts can be friends. */
  isAccount: boolean;
}

/** Last accepted pose of a client and when it was accepted (server clock, ms). */
interface AcceptedPose extends PositionCorrection {
  at: number;
}

export class ChurchRoom extends Room<{ state: ChurchState; metadata: { hall: number } }> {
  // The shared capacity (50), unless the dev-only override is set (see config.ts).
  override maxClients = config.MAX_PLAYERS_PER_ROOM;
  /** How long a dropped player keeps their place. A field so tests can use a short window. */
  reconnectGraceSeconds = RECONNECT_GRACE_SECONDS;

  /** The word filter. A field so tests can inject a small fake list (the real lists are never used in tests). */
  filterText: FilterText = moderation.filterText;

  /** Chat rules (length, rate, slow mode, duplicates). A field so tests can set slow mode. */
  chatGuard: ChatGuard = moderation.chatGuard;

  /** Decides who a join token belongs to. A field so tests can use an in-memory user store. */
  identity: IdentityService = identity;
  /** Makes a guest's user row on join. Swapped together with `identity`. */
  users: Pick<UserService, "ensureUser"> = users;
  /** Saves the name and look of an accepted join. A field so tests can use an in-memory store. */
  profiles: Pick<ProfileService, "save"> = profiles;
  /** Records visits and awards badges. A field so tests can use an in-memory store. */
  progress: Pick<BadgeService, "recordVisit" | "evaluate"> = badges;
  /** Says what a player has unlocked. A field so tests can use a test reward list. */
  unlocks: Pick<UnlockService, "allows"> = unlocks;

  /** Stores reports. A field so tests can use an in-memory store instead of the database. */
  reportService: ReportService = reports;

  /** The friend rules. A field so tests can use an in-memory store. */
  friendService: Pick<FriendService, "request"> = friends;
  /**
   * Which accounts are in which hall, app-wide. Swapped together with `friendService`. (Not
   * `presence`: Colyseus rooms already have one.)
   */
  friendPresence: PresenceService = presence;

  /** The app-wide candle registry. Swap it with `attachCandles` (tests give a room their own). */
  candleService: CandleService = candles;
  /** Seconds between expiry checks. A field so tests can use a short tick on `this.clock`. */
  candleExpiryCheckSeconds = CANDLE_EXPIRY_CHECK_SECONDS;
  private unsubscribeCandles: (() => void) | undefined;
  private candleTick: Delayed | undefined;
  private readonly candleLimiter = createRateLimiter({
    limitPerSecond: CANDLE_RATE_LIMIT_PER_SECOND,
    burst: CANDLE_RATE_LIMIT_BURST,
  });

  /** The last delivered chat messages (filtered text), for report excerpts. Memory only. */
  private readonly chatHistory = createChatHistory(CHAT_HISTORY_SIZE);
  // Burst guard per session; the per-guest rules live in the report service.
  private readonly reportLimiter = createRateLimiter({
    limitPerSecond: REPORT_LIMIT_COUNT / REPORT_LIMIT_WINDOW_SECONDS,
    burst: REPORT_LIMIT_COUNT,
  });

  /** Per-client block lists, in memory. Cleared when the client leaves. */
  private readonly blockLists = createBlockLists();
  private readonly blockListLimiter = createRateLimiter({
    limitPerSecond: BLOCK_LIST_MESSAGES_PER_SECOND,
    burst: BLOCK_LIST_MESSAGES_BURST,
  });
  // What each client was last told in `hiddenPlayers` (sorted ids joined), so only changes are sent.
  private readonly sentHidden = new Map<string, string>();

  // Clients that have sent their list at least once since joining.
  private readonly listed = new Set<string>();

  private chatCounter = 0;
  // A rejected sender gets at most one reply per interval, so spam cannot be turned into traffic.
  private readonly chatReplyLimiter = createRateLimiter({
    limitPerSecond: 1000 / CHAT_REJECTION_REPLY_INTERVAL_MS,
    burst: 1,
  });
  private readonly accepted = new Map<string, AcceptedPose>();
  private readonly moveLimiter = createRateLimiter({
    limitPerSecond: MOVE_MESSAGES_PER_SECOND_LIMIT,
  });
  // At most one rejection log line per client per second.
  private readonly rejectionLogLimiter = createRateLimiter({ limitPerSecond: 1 });
  private readonly rejections = new Map<string, number>();

  /**
   * How long each timed emote lasts, in seconds. A field so tests can use a short duration; the
   * timers run on `this.clock`, so tests can also drive them with a fake clock.
   */
  emoteDurations: Readonly<Partial<Record<EmoteName, number>>> = EMOTE_DURATION_SECONDS;
  private readonly emoteLimiter = createRateLimiter({
    limitPerSecond: EMOTE_RATE_LIMIT_PER_SECOND,
    burst: EMOTE_RATE_LIMIT_BURST,
  });
  // Where each player stood when their running emote began, for the cancel-on-move check.
  private readonly emoteOrigins = new Map<string, Point>();
  // One live timer at most per player, for a running timed emote.
  private readonly emoteTimers = new Map<string, Delayed>();

  // `sit` and `stand` share one limiter per client.
  private readonly seatLimiter = createRateLimiter({
    limitPerSecond: SIT_RATE_LIMIT_PER_SECOND,
    burst: SIT_RATE_LIMIT_BURST,
  });
  // The only writer of `state.seats` and `Player.seatId`. Made in `onCreate`, once the state exists.
  private seatService!: SeatService;

  /** True while this room holds a candle subscription or tick. For tests: it must be false once disposed. */
  get candlesAttached(): boolean {
    return this.unsubscribeCandles !== undefined || this.candleTick !== undefined;
  }

  /** Live emote timers. For tests: it must be 0 once everyone has left. */
  get liveEmoteTimers(): number {
    return this.emoteTimers.size;
  }

  /**
   * Runs before onJoin. The result is read back as `client.auth`. `guestId` is the `User.id` and
   * is never synced; `name` is the normalized, validated display name and `avatar` the validated
   * avatar (or the default when none was sent). The client's raw copies are never used.
   */
  override async onAuth(client: Client, options: unknown): Promise<AuthData> {
    const parsed = joinOptionsSchema.safeParse(options);
    if (!parsed.success) {
      // Only the avatar is wrong: a code of its own, so the client keeps its token.
      const onlyAvatar = parsed.error.issues.every((issue) => issue.path[0] === "avatar");
      if (onlyAvatar) {
        await this.authenticate(client, (options as { token?: unknown } | null | undefined)?.token);
        console.info(`join refused (invalid avatar) ${client.sessionId}`);
        throw new ServerError(400, INVALID_AVATAR_MESSAGE);
      }
      throw new ServerError(401, INVALID_TOKEN_MESSAGE);
    }
    const { userId: guestId, isAccount } = await this.authenticate(client, parsed.data.token);
    // Zod first (done above), then the word filter. A masked name is not a name, so refuse it.
    // Never log the name.
    if (this.filterText(parsed.data.name).flagged) {
      console.info(`join refused (name not allowed) ${client.sessionId}`);
      throw new ServerError(400, NAME_NOT_ALLOWED_MESSAGE);
    }
    const avatar = parsed.data.avatar ?? DEFAULT_AVATAR;
    if (!(await this.unlocks.allows(guestId, "outfitStyle", avatar.outfitStyle))) {
      console.info(`join refused (locked outfit) ${client.sessionId}`);
      throw new ServerError(400, INVALID_AVATAR_MESSAGE);
    }
    // A guest gets their row on the first join with a database. Not awaited: joining never
    // depends on it, and whatever refers to the row makes it first anyway.
    void this.users.ensureUser(guestId).catch((error: unknown) => {
      console.warn(`user row not made (${error instanceof Error ? error.name : "error"})`);
    });
    return {
      guestId,
      name: parsed.data.name,
      avatar,
      isAccount,
    };
  }

  /** Who is behind a token, or the refusal the client maps to a fixed message. */
  private async authenticate(
    client: Client,
    token: unknown,
  ): Promise<{ userId: string; isAccount: boolean }> {
    const result = await this.identity.resolve(token);
    if (!result.ok) {
      if (result.reason === "account_unavailable") {
        throw new ServerError(503, ACCOUNT_UNAVAILABLE_MESSAGE);
      }
      throw new ServerError(401, INVALID_TOKEN_MESSAGE);
    }
    if (result.banned) {
      console.info(`join refused (banned) ${client.sessionId}`);
      throw new ServerError(403, BANNED_MESSAGE);
    }
    return result;
  }

  override async onCreate() {
    this.state = new ChurchState();
    this.seatService = createSeatService(this.state);
    this.onMessage(MESSAGE.move, (client, payload: unknown) => this.handleMove(client, payload));
    this.onMessage(MESSAGE.chat, (client, payload: unknown) => this.handleChat(client, payload));
    this.onMessage(MESSAGE.emote, (client, payload: unknown) => this.handleEmote(client, payload));
    this.onMessage(MESSAGE.sit, (client, payload: unknown) => this.handleSit(client, payload));
    this.onMessage(MESSAGE.stand, (client, payload: unknown) => this.handleStand(client, payload));
    this.onMessage(MESSAGE.lightCandle, (client, payload: unknown) =>
      this.handleLightCandle(client, payload),
    );
    this.onMessage(MESSAGE.report, (client, payload: unknown) =>
      this.handleReport(client, payload),
    );
    this.onMessage(MESSAGE.friendRequest, (client, payload: unknown) =>
      this.handleFriendRequest(client, payload),
    );
    this.onMessage(MESSAGE.blockList, (client, payload: unknown) =>
      this.handleBlockList(client, payload),
    );
    const hall = await this.pickHall();
    this.state.hall = hall;
    await this.setMetadata({ hall });
    await this.attachCandles(this.candleService);
    console.info(`room created ${this.roomId} (hall ${hall})`);
  }

  /**
   * Starts mirroring a candle service into `state.candles`: waits (at most 3 s) for its saved
   * candles, subscribes, and checks expiry on `this.clock`. A database that is down does not stop
   * the room opening: it starts with no candles and the tick keeps asking the service to retry.
   * Calling it again replaces the service (tests, "restart").
   */
  async attachCandles(service: CandleService): Promise<void> {
    this.detachCandles();
    this.candleService = service;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    await Promise.race([
      service.ready(),
      new Promise<void>((resolve) => {
        timeout = setTimeout(resolve, CANDLE_LOAD_TIMEOUT_MS);
      }),
    ]);
    clearTimeout(timeout);
    this.reconcileCandles();
    this.unsubscribeCandles = service.subscribe(() => this.reconcileCandles());
    this.candleTick = this.clock.setInterval(() => {
      // Retries a failed load too (the service throttles it); never rejects.
      void service.ready();
      service.pruneExpired();
      this.reconcileCandles();
    }, this.candleExpiryCheckSeconds * 1000);
  }

  private detachCandles() {
    this.unsubscribeCandles?.();
    this.unsubscribeCandles = undefined;
    this.candleTick?.clear();
    this.candleTick = undefined;
  }

  /** Makes `state.candles` match the registry: adds the missing, removes the gone or replaced. */
  private reconcileCandles() {
    const active = this.candleService.active();
    const wanted = new Map(active.map((candle) => [candle.slotId, candle]));
    for (const slotId of [...this.state.candles.keys()]) {
      if (wanted.get(slotId)?.id !== this.state.candles.get(slotId)?.id) {
        this.state.candles.delete(slotId);
      }
    }
    for (const candle of active) {
      if (this.state.candles.has(candle.slotId)) continue;
      const entry = new Candle();
      entry.id = candle.id;
      entry.slotId = candle.slotId;
      entry.ownerName = candle.ownerName;
      entry.ownerKey = candle.ownerKey;
      entry.intention = candle.publicIntention;
      entry.styleId = candle.styleId;
      entry.expiresAt = candle.expiresAt;
      this.state.candles.set(candle.slotId, entry);
    }
  }

  /**
   * validate payload → rate limit → player exists → slot known and in range → style unlocked →
   * candle service → reply to the sender. The owner, name and time are the server's. The state change reaches every
   * room through the service's subscription. Never logs the text.
   */
  private async handleLightCandle(client: Client, payload: unknown) {
    const parsed = lightCandleSchema.safeParse(payload);
    if (!parsed.success) return;
    const reply = (reason?: CandleFailure) => {
      const result: CandleResult = reason ? { ok: false, reason } : { ok: true };
      client.send(MESSAGE.candleResult, result);
    };
    if (!this.candleLimiter.allow(client.sessionId)) return reply("rate_limited");
    const player = this.state.players.get(client.sessionId);
    const last = this.accepted.get(client.sessionId);
    const auth = client.auth as { guestId: string } | undefined;
    if (!player || !last || !auth) return;

    const slot = interactableById(parsed.data.slotId);
    if (!slot || slot.kind !== "candleSlot") return reply("unknown_slot");
    if (distanceToInteractable(last.x, last.z, slot) > slot.reach + INTERACT_SERVER_SLACK) {
      return reply("too_far");
    }
    const { styleId } = parsed.data;
    if (!(await this.unlocks.allows(auth.guestId, "candleStyle", styleId))) return reply("locked");

    const outcome = await this.candleService.light({
      guestId: auth.guestId,
      ownerName: player.name,
      slotId: slot.id,
      intention: parsed.data.intention,
      isPublic: parsed.data.isPublic,
      styleId,
    });
    reply(outcome.ok ? undefined : outcome.reason);
    // After the reply: the candle never waits for, or fails with, a badge.
    if (outcome.ok) {
      void this.progress.evaluate(auth.guestId).catch((error: unknown) => {
        console.warn(`badges not updated (${error instanceof Error ? error.name : "error"})`);
      });
    }
  }

  /**
   * The lowest hall number no other live church room uses. Two rooms created at the same
   * moment may pick the same number; that is accepted, because the number is only a label.
   */
  private async pickHall(): Promise<number> {
    const rooms = await matchMaker.query({ name: ROOM_NAME });
    const used = rooms
      .filter((room) => room.roomId !== this.roomId)
      .map((room) => (room.metadata as { hall?: unknown } | undefined)?.hall)
      .filter((hall): hall is number => typeof hall === "number");
    return lowestFreeHall(used);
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
      // Only an accepted move can end an emote: a rejected one changes nothing.
      const origin = this.emoteOrigins.get(client.sessionId);
      if (origin && shouldCancelOnMove(origin, move, move.anim)) this.endEmote(client.sessionId);
      // Likewise only an accepted move can stand a seated player up (no teleport: the client is
      // already where it says it is).
      const seat = seatById(this.seatService.seatOf(client.sessionId));
      if (seat && shouldReleaseOnMove(seat, move, move.anim)) {
        this.seatService.release(client.sessionId);
      }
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

  /**
   * validate payload → rate limit → player exists → rules → state + timer. The server alone
   * writes `Player.emote`; the client mirrors it. Over the limit: dropped silently.
   */
  private handleEmote(client: Client, payload: unknown) {
    const parsed = emoteMessageSchema.safeParse(payload);
    if (!parsed.success) return;
    if (!this.emoteLimiter.allow(client.sessionId)) return;
    const player = this.state.players.get(client.sessionId);
    const last = this.accepted.get(client.sessionId);
    if (!player || !last) return;
    // Seated players do not emote (open question in progress-tracker.md).
    if (player.seatId !== "") return;

    const change = nextEmote(player.emote, parsed.data.emote);
    if (!change.changed) return;
    this.clearEmoteTimer(client.sessionId);
    player.emote = change.emote;
    if (change.emote === "") {
      this.emoteOrigins.delete(client.sessionId);
      return;
    }
    this.emoteOrigins.set(client.sessionId, { x: last.x, y: last.y, z: last.z });
    const seconds = this.emoteDurations[change.emote];
    if (seconds === undefined) return; // held: stays until a move, a toggle or another emote
    const timer = this.clock.setTimeout(() => {
      // Cleared timers never run, so this one belongs to the emote that is still playing.
      this.emoteTimers.delete(client.sessionId);
      this.endEmote(client.sessionId);
    }, seconds * 1000);
    this.emoteTimers.set(client.sessionId, timer);
  }

  /**
   * validate payload → rate limit → player exists → not seated → seat service → pose. The server
   * picks the seat: the client names a pew or bench, never a seat. A refusal gets `sitRejected`;
   * success has no reply (the state change and the `positionCorrection` are the answer).
   */
  private handleSit(client: Client, payload: unknown) {
    const parsed = sitMessageSchema.safeParse(payload);
    if (!parsed.success) return;
    if (!this.seatLimiter.allow(client.sessionId)) return;
    const player = this.state.players.get(client.sessionId);
    const last = this.accepted.get(client.sessionId);
    if (!player || !last) return;

    const { furnitureId } = parsed.data;
    const refuse = (reason: SitRejectionReason) => {
      const rejected: SitRejected = { furnitureId, reason };
      client.send(MESSAGE.sitRejected, rejected);
    };
    if (this.seatService.seatOf(client.sessionId) !== "") return refuse("already_seated");

    const choice = assignSeat(last, seatsOfFurniture(furnitureId), (id) =>
      this.seatService.isOccupied(id),
    );
    if (!choice.ok) return refuse(choice.reason);
    if (!this.seatService.occupy(choice.seat.id, client.sessionId)) return refuse("full");

    this.endEmote(client.sessionId);
    this.placePlayer(client, player, {
      x: choice.seat.x,
      y: choice.seat.y,
      z: choice.seat.z,
      rotY: choice.seat.rotY,
    });
  }

  /**
   * validate payload → rate limit → seated? → release → exit pose. Where the player ends up is
   * decided here and nowhere else: `SEAT_EXIT_DISTANCE` in front of the seat, on the floor.
   */
  private handleStand(client: Client, payload: unknown) {
    const parsed = standMessageSchema.safeParse(payload);
    if (!parsed.success) return;
    if (!this.seatLimiter.allow(client.sessionId)) return;
    const player = this.state.players.get(client.sessionId);
    if (!player) return;
    const seat = seatById(this.seatService.seatOf(client.sessionId));
    if (!seat) return;

    this.seatService.release(client.sessionId);
    this.placePlayer(client, player, {
      x: seat.exitX,
      y: SPAWN_POINT.y, // every floor is at the spawn height (grey-box world)
      z: seat.exitZ,
      rotY: seat.rotY,
    });
  }

  /**
   * Moves a player by the server's decision (a seat or its exit point): writes the state, makes
   * it the last accepted pose so the next `move` is judged from there, and tells the client to
   * go there through the same correction path as a rejected move.
   */
  private placePlayer(client: Client, player: Player, pose: PositionCorrection) {
    player.x = pose.x;
    player.y = pose.y;
    player.z = pose.z;
    player.rotY = pose.rotY;
    player.anim = "idle";
    this.accepted.set(client.sessionId, { ...pose, at: Date.now() });
    client.send(MESSAGE.positionCorrection, pose);
  }

  /** Clears the emote and everything kept for it. Safe when no emote is running. */
  private endEmote(sessionId: string) {
    this.clearEmoteTimer(sessionId);
    this.emoteOrigins.delete(sessionId);
    const player = this.state.players.get(sessionId);
    if (player && player.emote !== "") player.emote = "";
  }

  private clearEmoteTimer(sessionId: string) {
    this.emoteTimers.get(sessionId)?.clear();
    this.emoteTimers.delete(sessionId);
  }

  /** validate payload → rate limit → store → tell every client whose hidden set changed. */
  private handleBlockList(client: Client, payload: unknown) {
    const parsed = blockListMessageSchema.safeParse(payload);
    if (!parsed.success) return;
    if (!this.blockListLimiter.allow(client.sessionId)) return;
    this.blockLists.set(client.sessionId, parsed.data.entries);
    this.friendPresence.setBlocked(
      this.presenceKey(client),
      this.blockLists.blockedKeys(client.sessionId),
    );
    // The first list after joining also repeats a non-empty hidden set: the join-time send may
    // have come before the client was listening for it.
    const first = !this.listed.has(client.sessionId);
    this.listed.add(client.sessionId);
    this.syncHiddenPlayers(first ? client.sessionId : undefined);
  }

  /**
   * validate payload → rate limit → resolve the target from server data → report service → reply
   * to the sender only. The client sends a session id and a reason; guest ids never come from it.
   */
  private async handleReport(client: Client, payload: unknown) {
    const parsed = reportMessageSchema.safeParse(payload);
    if (!parsed.success) return;
    const reply = (result: ReportResult) => client.send(MESSAGE.reportResult, result);
    if (!this.reportLimiter.allow(client.sessionId)) {
      reply({ ok: false, reason: "rate_limited" });
      return;
    }
    const auth = client.auth as { guestId: string } | undefined;
    if (!auth) return;
    const targetClient = this.clients.find((other) => other.sessionId === parsed.data.targetId);
    const targetPlayer = targetClient && this.state.players.get(targetClient.sessionId);
    const targetAuth = targetClient?.auth as { guestId: string } | undefined;
    const target =
      targetPlayer && targetAuth
        ? { guestId: targetAuth.guestId, userKey: targetPlayer.userKey, name: targetPlayer.name }
        : null;

    const outcome = await this.reportService.report({
      reporter: { guestId: auth.guestId, sessionId: client.sessionId },
      target,
      reason: parsed.data.reason,
      roomId: this.roomId,
      hall: this.state.hall,
      history: this.chatHistory,
    });
    // The client may have left while the write was running.
    reply(outcome.ok ? { ok: true } : { ok: false, reason: outcome.reason });
  }

  /**
   * validate payload → resolve both players from server data → friend service (which rate limits)
   * → reply to the sender only. The client sends a session id; account ids never come from it.
   */
  private async handleFriendRequest(client: Client, payload: unknown) {
    const parsed = friendRequestMessageSchema.safeParse(payload);
    if (!parsed.success) return;
    const from = client.auth as AuthData | undefined;
    if (!from) return;
    const { targetId } = parsed.data;
    const to = this.clients.find((other) => other.sessionId === targetId)?.auth as
      AuthData | undefined;
    const outcome = await this.friendService.request({
      from: { userId: from.guestId, isAccount: from.isAccount },
      to: to ? { userId: to.guestId, isAccount: to.isAccount } : null,
      blocked: this.blockLists.hiddenFor(client.sessionId).includes(targetId),
    });
    const result: FriendRequestResult = outcome.ok
      ? { ok: true }
      : { ok: false, reason: outcome.reason };
    client.send(MESSAGE.friendRequestResult, result);
  }

  /** Session ids are only unique within a room. */
  private presenceKey(client: Client): string {
    return `${this.roomId}:${client.sessionId}`;
  }

  /** Sends `hiddenPlayers` to each client whose set differs from what it was last sent. */
  private syncHiddenPlayers(repeatFor?: string) {
    for (const client of this.clients) {
      const ids = this.blockLists.hiddenFor(client.sessionId);
      const signature = ids.join(",");
      const unchanged = signature === (this.sentHidden.get(client.sessionId) ?? "");
      const repeat = client.sessionId === repeatFor && ids.length > 0;
      if (unchanged && !repeat) continue;
      this.sentHidden.set(client.sessionId, signature);
      const message: HiddenPlayers = { ids };
      client.send(MESSAGE.hiddenPlayers, message);
    }
  }

  /**
   * validate payload → player exists → guard (clean, length, rate, slow mode, duplicate) → word
   * filter → deliver. The name, id and time are the server's, never the client's.
   * Never logs the text.
   */
  private handleChat(client: Client, payload: unknown) {
    const parsed = chatMessageRequestSchema.safeParse(payload);
    if (!parsed.success) return;
    const player = this.state.players.get(client.sessionId);
    if (!player) return;

    const check = this.chatGuard.checkChat(client.sessionId, parsed.data.text);
    if (!check.ok) {
      if (this.chatReplyLimiter.allow(client.sessionId)) {
        const rejected: ChatRejected = { reason: check.reason };
        if (check.retryAfterMs !== undefined) rejected.retryAfterMs = check.retryAfterMs;
        client.send(MESSAGE.chatRejected, rejected);
      }
      console.info(`chat rejected (${check.reason}) ${client.sessionId}`);
      return;
    }

    // Moderation before broadcast (invariant 2): masked, not refused.
    const filtered = this.filterText(check.text);
    this.chatCounter += 1;
    const message: ChatMessage = {
      id: String(this.chatCounter),
      senderId: client.sessionId,
      name: player.name,
      text: filtered.text,
      at: Date.now(),
    };
    this.chatHistory.add({
      senderId: client.sessionId,
      senderKey: player.userKey,
      name: player.name,
      text: filtered.text,
      at: message.at,
    });
    // Mute and block: a recipient who muted or blocked the sender, or was blocked by them, gets
    // nothing, and nobody is told.
    deliverChat(this.clients, client, message, (recipient, sender) =>
      this.blockLists.canReceiveChat(recipient.sessionId, sender.sessionId),
    );
  }

  override onJoin(client: Client, _options: unknown, auth: AuthData) {
    const player = new Player();
    player.id = client.sessionId;
    player.name = auth.name;
    player.userKey = deriveUserKey(auth.guestId, config.GUEST_TOKEN_SECRET);
    player.bodyPreset = auth.avatar.bodyPreset;
    player.outfitColor = auth.avatar.outfitColor;
    player.outfitStyle = auth.avatar.outfitStyle;
    // The joiner is not in `players` yet. Walked, seated and reconnecting players all count.
    const spawn = freeSpawnPosition([...this.state.players.values()]);
    player.x = spawn.x;
    player.y = spawn.y;
    player.z = spawn.z;
    player.anim = "idle";
    this.state.players.set(client.sessionId, player);
    // Saved from what `onAuth` validated and moderated, never from the raw options. Not awaited:
    // playing never depends on it. The name is not logged.
    void this.profiles.save(auth.guestId, auth.name, auth.avatar).catch((error: unknown) => {
      console.warn(`profile not saved (${error instanceof Error ? error.name : "error"})`);
    });
    // A visit is an accepted join; a reconnect does not come through here. Not awaited either.
    void this.progress.recordVisit(auth.guestId).catch((error: unknown) => {
      console.warn(`visit not recorded (${error instanceof Error ? error.name : "error"})`);
    });
    this.blockLists.join(client.sessionId, player.userKey);
    if (auth.isAccount) {
      this.friendPresence.enter(this.presenceKey(client), {
        userId: auth.guestId,
        userKey: player.userKey,
        roomId: this.roomId,
        hall: this.state.hall,
      });
    }
    // Someone here may have this guest on their saved list: the new session id must be hidden.
    this.syncHiddenPlayers();
    this.accepted.set(client.sessionId, {
      x: spawn.x,
      y: spawn.y,
      z: spawn.z,
      rotY: 0,
      at: Date.now(),
    });
    console.info(
      `client joined ${client.sessionId} (hall ${this.state.hall}, ${this.clients.length}/${this.maxClients})`,
    );
  }

  /**
   * The connection broke without a normal leave (network loss, killed tab). Keep the player in
   * place for the grace window. If the same client comes back, `onReconnect` runs; otherwise the
   * room then calls `onLeave`, which removes the player. The guest token is not checked again:
   * the SDK's reconnection token proves the session.
   */
  override async onDrop(client: Client) {
    console.info(`client dropped ${client.sessionId} (hall ${this.state.hall})`);
    try {
      await this.allowReconnection(client, this.reconnectGraceSeconds);
    } catch {
      // Window over, or the room is closing. onLeave cleans up.
    }
  }

  override onReconnect(client: Client) {
    // The time spent away must not count as movement time for the speed check. The stored pose
    // stays the truth; the client is told to go back to it.
    const last = this.accepted.get(client.sessionId);
    if (last) last.at = Date.now();
    // The client may be a fresh page with an empty hidden set: always tell it where it stands.
    const ids = this.blockLists.hiddenFor(client.sessionId);
    this.sentHidden.set(client.sessionId, ids.join(","));
    client.send(MESSAGE.hiddenPlayers, { ids } satisfies HiddenPlayers);
    console.info(`client reconnected ${client.sessionId} (hall ${this.state.hall})`);
  }

  override onLeave(client: Client) {
    // Before the player is removed. This also runs when the reconnect window ends.
    this.seatService.release(client.sessionId);
    this.seatLimiter.forget(client.sessionId);
    this.clearEmoteTimer(client.sessionId);
    this.emoteOrigins.delete(client.sessionId);
    this.emoteLimiter.forget(client.sessionId);
    this.state.players.delete(client.sessionId);
    this.accepted.delete(client.sessionId);
    this.rejections.delete(client.sessionId);
    this.moveLimiter.forget(client.sessionId);
    this.chatGuard.forget(client.sessionId);
    this.chatReplyLimiter.forget(client.sessionId);
    this.rejectionLogLimiter.forget(client.sessionId);
    this.blockLists.forget(client.sessionId);
    this.friendPresence.leave(this.presenceKey(client));
    this.blockListLimiter.forget(client.sessionId);
    this.reportLimiter.forget(client.sessionId);
    this.candleLimiter.forget(client.sessionId);
    this.sentHidden.delete(client.sessionId);
    this.listed.delete(client.sessionId);
    this.syncHiddenPlayers();
    console.info(`client left ${client.sessionId} (hall ${this.state.hall})`);
  }

  override onDispose() {
    this.detachCandles();
    for (const timer of this.emoteTimers.values()) timer.clear();
    this.emoteTimers.clear();
    this.emoteOrigins.clear();
    this.seatService.clear();
    this.chatHistory.clear();
    console.info(`room disposed ${this.roomId} (hall ${this.state.hall})`);
  }
}
