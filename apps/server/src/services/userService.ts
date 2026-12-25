import type { UserRecord, UserStore } from "./userStore";

export type LinkOutcome = { ok: true; userId: string } | { ok: false; reason: "banned" };

export interface UserService {
  /** False when there is no database: guests then play without a row. */
  available(): boolean;
  /** Makes the guest's row before something refers to it. No-op without a database. */
  ensureUser(id: string): Promise<void>;
  findById(id: string): Promise<UserRecord | null>;
  findByAuthId(authId: string): Promise<UserRecord | null>;
  /**
   * The account's row (Spec 49): the one it already has, else the guest's row linked in place,
   * else a new one. A banned player is refused, and a banned guest is not linked.
   */
  link(request: { authId: string; guestId?: string }): Promise<LinkOutcome>;
}

export function isBanned(user: Pick<UserRecord, "bannedUntil">, now: number): boolean {
  return user.bannedUntil !== null && user.bannedUntil > now;
}

interface Options {
  store: UserStore;
  now?: () => number;
}

export function createUserService({ store, now = Date.now }: Options): UserService {
  const outcome = (user: UserRecord): LinkOutcome =>
    isBanned(user, now()) ? { ok: false, reason: "banned" } : { ok: true, userId: user.id };

  async function linkGuest(guestId: string, authId: string): Promise<LinkOutcome | null> {
    await store.ensure(guestId);
    const guest = await store.findById(guestId);
    if (guest && isBanned(guest, now())) return { ok: false, reason: "banned" };
    const linked = await store.linkGuest(guestId, authId);
    return linked ? outcome(linked) : null;
  }

  return {
    available: () => store.available(),

    async ensureUser(id) {
      if (store.available()) await store.ensure(id);
    },

    findById: (id) => store.findById(id),
    findByAuthId: (authId) => store.findByAuthId(authId),

    async link({ authId, guestId }) {
      const existing = await store.findByAuthId(authId);
      if (existing) return outcome(existing);
      if (guestId !== undefined) {
        const linked = await linkGuest(guestId, authId);
        if (linked) return linked;
      }
      const made = await store.createAccount(authId);
      if (made) return outcome(made);
      // Another call for the same account got there first.
      const winner = await store.findByAuthId(authId);
      if (!winner) throw new Error("account row missing");
      return outcome(winner);
    },
  };
}
