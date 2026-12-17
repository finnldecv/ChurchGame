/** One delivered chat message, kept for report excerpts. The text is the filtered text. */
export interface HistoryEntry {
  senderId: string;
  /** Public pseudonym of the sender (`Player.userKey`), stable across session ids. */
  senderKey: string;
  name: string;
  text: string;
  /** Server time, ms since the epoch. */
  at: number;
}

export interface ChatHistory {
  add(entry: HistoryEntry): void;
  /** Up to `count` entries not older than `windowMs` before `now`, newest first. */
  recent(options: { count: number; windowMs: number; now: number }): HistoryEntry[];
  clear(): void;
  readonly size: number;
}

/** A ring buffer of the last `capacity` delivered messages of one room. In memory only. */
export function createChatHistory(capacity: number): ChatHistory {
  const slots: (HistoryEntry | undefined)[] = new Array(capacity).fill(undefined);
  let next = 0;
  let size = 0;

  return {
    add(entry) {
      slots[next] = entry;
      next = (next + 1) % capacity;
      size = Math.min(size + 1, capacity);
    },
    recent({ count, windowMs, now }) {
      const found: HistoryEntry[] = [];
      for (let i = 1; i <= size && found.length < count; i++) {
        const entry = slots[(next - i + capacity) % capacity];
        if (!entry) break;
        // Entries are in time order, so the first one outside the window ends the search.
        if (now - entry.at > windowMs) break;
        found.push(entry);
      }
      return found;
    },
    clear() {
      slots.fill(undefined);
      next = 0;
      size = 0;
    },
    get size() {
      return size;
    },
  };
}
