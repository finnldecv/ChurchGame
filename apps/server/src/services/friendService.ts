import {
  FRIENDS_MAX,
  FRIEND_PENDING_SENT_MAX,
  FRIEND_REQUEST_LIMIT_COUNT,
  FRIEND_REQUEST_LIMIT_WINDOW_SECONDS,
  type FriendFailure,
  type FriendItem,
} from "@church/shared";
import { orderedPair, type FriendStore, type FriendshipView } from "./friendStore";
import type { Presence, PresenceService } from "./presenceService";
import { createRateLimiter } from "./rateLimiter";
import { deriveUserKey } from "./userKey";
import { withTimeout } from "./withTimeout";

/** A player as the server knows them. Never from a client. */
export interface FriendParty {
  userId: string;
  isAccount: boolean;
}

export interface FriendRequest {
  from: FriendParty;
  /** Null when the session id matched nobody in the room. */
  to: FriendParty | null;
  /** Either side blocks the other. */
  blocked: boolean;
}

export type FriendOutcome = { ok: true } | { ok: false; reason: FriendFailure };
/** `not_found` covers every row that is not the caller's to act on. */
export type FriendChange = "ok" | "not_found" | "limit" | "unavailable";
export type FriendHallOutcome =
  { ok: true; value: Presence } | { ok: false; reason: "not_found" | "unavailable" };

export interface FriendService {
  request(request: FriendRequest): Promise<FriendOutcome>;
  /** The caller's rows, or null when they cannot be read. */
  list(userId: string): Promise<FriendItem[] | null>;
  accept(userId: string, friendshipId: string): Promise<FriendChange>;
  /** Decline, cancel or remove: the row is deleted, so a refusal leaves no record. */
  remove(userId: string, friendshipId: string): Promise<FriendChange>;
  /** The room to join to be with an accepted friend. */
  hall(userId: string, friendshipId: string): Promise<FriendHallOutcome>;
}

interface Options {
  store: FriendStore;
  presence: PresenceService;
  /** For the friend's `userKey`. */
  secret: string;
  now?: () => number;
}

/** A friend who never had a name saved. */
const UNNAMED = "A player";

const accepted = (rows: FriendshipView[]) => rows.filter((row) => row.status === "accepted").length;

/**
 * The friend rules (Spec 53). The server alone decides who is friends with whom and who may learn
 * a friend's hall. A row's foreign keys point at account users, which exist by definition: no
 * `ensureUser` is needed. Logs never carry names or ids of accounts.
 */
export function createFriendService({
  store,
  presence,
  secret,
  now = Date.now,
}: Options): FriendService {
  // Per user, not per connection: rejoining or changing hall does not reset it.
  const limiter = createRateLimiter({
    limitPerSecond: FRIEND_REQUEST_LIMIT_COUNT / FRIEND_REQUEST_LIMIT_WINDOW_SECONDS,
    burst: FRIEND_REQUEST_LIMIT_COUNT,
    now,
  });

  function failed(error: unknown) {
    console.error(`friends store failed (${error instanceof Error ? error.name : "error"})`);
  }

  /** Runs `work` against the database, or gives `fallback` when there is none or it fails. */
  async function guarded<T>(fallback: T, work: () => Promise<T>): Promise<T> {
    if (!store.available()) return fallback;
    try {
      return await withTimeout(work());
    } catch (error) {
      failed(error);
      return fallback;
    }
  }

  async function add(from: string, to: string): Promise<FriendOutcome> {
    const mine = await store.listFor(from);
    const existing = mine.find((row) => row.otherId === to);
    if (existing) {
      if (existing.status === "accepted" || existing.requestedById === from) {
        return { ok: false, reason: "already" };
      }
    }
    const theirs = await store.listFor(to);
    if (accepted(mine) >= FRIENDS_MAX || accepted(theirs) >= FRIENDS_MAX) {
      return { ok: false, reason: "limit" };
    }
    // They already asked: asking back accepts, so a pair never has two rows.
    if (existing) {
      await store.accept(existing.id);
      return { ok: true };
    }
    const waiting = mine.filter((row) => row.status === "pending" && row.requestedById === from);
    if (waiting.length >= FRIEND_PENDING_SENT_MAX) return { ok: false, reason: "limit" };
    const made = await store.create({ ...orderedPair(from, to), requestedById: from });
    // The other one's request arrived between the read and the write: answer that one.
    return made ? { ok: true } : add(from, to);
  }

  /** The row, when the caller is one of its two. */
  async function own(userId: string, friendshipId: string) {
    const row = await store.findById(friendshipId);
    return row && (row.userLowId === userId || row.userHighId === userId) ? row : null;
  }

  return {
    async request({ from, to, blocked }) {
      if (!limiter.allow(from.userId)) return { ok: false, reason: "rate_limited" };
      if (!from.isAccount) return { ok: false, reason: "not_member" };
      if (!to) return { ok: false, reason: "not_found" };
      if (to.userId === from.userId) return { ok: false, reason: "self" };
      if (!to.isAccount) return { ok: false, reason: "target_not_member" };
      return guarded<FriendOutcome>({ ok: false, reason: "unavailable" }, async () => {
        // Looks exactly like success: a block is never revealed.
        if (blocked) return { ok: true };
        return add(from.userId, to.userId);
      });
    },

    list: (userId) =>
      guarded<FriendItem[] | null>(null, async () =>
        (await store.listFor(userId)).map((row) => {
          const item: FriendItem = {
            id: row.id,
            name: row.otherName ?? UNNAMED,
            userKey: deriveUserKey(row.otherId, secret),
            status: row.status,
            incoming: row.status === "pending" && row.requestedById !== userId,
          };
          const hall =
            row.status === "accepted" ? presence.hallOf(userId, row.otherId)?.hall : undefined;
          return hall === undefined ? item : { ...item, hall };
        }),
      ),

    accept: (userId, friendshipId) =>
      guarded<FriendChange>("unavailable", async () => {
        const row = await own(userId, friendshipId);
        if (!row || row.status !== "pending" || row.requestedById === userId) return "not_found";
        const full = async (id: string) => accepted(await store.listFor(id)) >= FRIENDS_MAX;
        if ((await full(userId)) || (await full(row.requestedById))) return "limit";
        await store.accept(row.id);
        return "ok";
      }),

    remove: (userId, friendshipId) =>
      guarded<FriendChange>("unavailable", async () => {
        const row = await own(userId, friendshipId);
        if (!row) return "not_found";
        await store.delete(row.id);
        return "ok";
      }),

    hall: (userId, friendshipId) =>
      guarded<FriendHallOutcome>({ ok: false, reason: "unavailable" }, async () => {
        const row = await own(userId, friendshipId);
        if (row?.status !== "accepted") return { ok: false, reason: "not_found" };
        const friendId = row.userLowId === userId ? row.userHighId : row.userLowId;
        const value = presence.hallOf(userId, friendId);
        return value ? { ok: true, value } : { ok: false, reason: "not_found" };
      }),
  };
}
