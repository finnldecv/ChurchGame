import {
  canReceiveChat,
  isHiddenBetween,
  sanitizeBlockEntries,
  type BlockMap,
} from "@church/shared";

interface Entry {
  key: string;
  list: BlockMap;
}

export interface BlockLists {
  /** A client joined: remember its key, with an empty list. */
  join(sessionId: string, userKey: string): void;
  /** The client sent its whole list. Bad entries, its own key and the excess are dropped. */
  set(sessionId: string, raw: readonly unknown[]): void;
  forget(sessionId: string): void;
  /** The user keys that session blocks (not those it only mutes). */
  blockedKeys(sessionId: string): ReadonlySet<string>;
  /** Chat from `senderId` may go to `recipientId`. Unknown ids are treated as not blocked. */
  canReceiveChat(recipientId: string, senderId: string): boolean;
  /** Session ids with a block in either direction to `sessionId`, sorted. */
  hiddenFor(sessionId: string): string[];
}

/**
 * Block lists of the clients in one room, in memory only. The device owns the list; the server
 * keeps a copy for as long as the client is connected.
 */
export function createBlockLists(): BlockLists {
  const entries = new Map<string, Entry>();

  return {
    join(sessionId, userKey) {
      entries.set(sessionId, { key: userKey, list: new Map() });
    },
    set(sessionId, raw) {
      const entry = entries.get(sessionId);
      if (entry) entry.list = sanitizeBlockEntries(raw, entry.key);
    },
    forget(sessionId) {
      entries.delete(sessionId);
    },
    blockedKeys(sessionId) {
      const list = entries.get(sessionId)?.list ?? new Map();
      return new Set([...list].filter(([, mode]) => mode === "block").map(([key]) => key));
    },
    canReceiveChat(recipientId, senderId) {
      const recipient = entries.get(recipientId);
      const sender = entries.get(senderId);
      if (!recipient || !sender) return true;
      return canReceiveChat(recipient, sender);
    },
    hiddenFor(sessionId) {
      const me = entries.get(sessionId);
      if (!me) return [];
      const hidden: string[] = [];
      for (const [otherId, other] of entries) {
        if (otherId !== sessionId && isHiddenBetween(me, other)) hidden.push(otherId);
      }
      return hidden.sort();
    },
  };
}
