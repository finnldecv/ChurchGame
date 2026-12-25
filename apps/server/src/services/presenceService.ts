/** One joined connection of an account. */
export interface PresenceEntry {
  userId: string;
  userKey: string;
  roomId: string;
  hall: number;
}

export interface Presence {
  roomId: string;
  hall: number;
}

export interface PresenceService {
  /** A player joined a hall. `session` is unique across rooms. */
  enter(session: string, entry: PresenceEntry): void;
  /** The user keys that session blocks, from its `blockList` message. */
  setBlocked(session: string, userKeys: ReadonlySet<string>): void;
  leave(session: string): void;
  /**
   * Where `friendId` is, or null when they are not in a hall, when the viewer is not either, or
   * when one of them blocks the other (Spec 53). Whether they are friends is the caller's question.
   */
  hallOf(viewerId: string, friendId: string): Presence | null;
  size(): number;
}

interface Session extends PresenceEntry {
  /** Null until the block list arrives: until then nobody learns where this session is. */
  blocked: ReadonlySet<string> | null;
}

/**
 * Who is in which hall, app-wide and in memory only. Like the candle registry it needs **one server
 * process**.
 */
export function createPresenceService(): PresenceService {
  // Insertion order: the last session of a user is the hall they moved to last.
  const sessions = new Map<string, Session>();

  const listedSessions = (userId: string) =>
    [...sessions.values()].filter((entry) => entry.userId === userId && entry.blocked !== null);

  const blocks = (from: Session[], to: Session[]) =>
    from.some((a) => to.some((b) => a.blocked?.has(b.userKey)));

  return {
    enter(session, entry) {
      sessions.delete(session);
      sessions.set(session, { ...entry, blocked: null });
    },
    setBlocked(session, userKeys) {
      const entry = sessions.get(session);
      if (entry) entry.blocked = userKeys;
    },
    leave(session) {
      sessions.delete(session);
    },
    hallOf(viewerId, friendId) {
      const viewer = listedSessions(viewerId);
      const friend = listedSessions(friendId);
      const latest = friend.at(-1);
      if (!latest || viewer.length === 0) return null;
      if (blocks(viewer, friend) || blocks(friend, viewer)) return null;
      return { roomId: latest.roomId, hall: latest.hall };
    },
    size: () => sessions.size,
  };
}
