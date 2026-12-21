interface Slot<T> {
  id: string | null;
  item: T;
}

export interface SlotPoolHooks<T> {
  /** Makes one pooled item. Called lazily, at most `capacity` times in total until the capacity grows. */
  create: () => T;
  /** Frees what `create` made. Called when the pool shrinks or is disposed. */
  destroy: (item: T) => void;
  /** An avatar takes a slot (`item` may have shown someone else before). */
  onAssign?: (item: T, id: string) => void;
  /** An avatar gives its slot back. */
  onRelease?: (item: T, id: string) => void;
}

/**
 * A fixed set of reusable slots for rigged avatars (Spec 31). Making a rig (clone, skeleton, mixer)
 * is the expensive part, so a slot is made once and handed from one player to the next: after the
 * pool has been filled once, players joining and leaving create nothing.
 */
export class SlotPool<T> {
  private slots: Slot<T>[] = [];
  private readonly byId = new Map<string, Slot<T>>();
  private capacity: number;

  constructor(
    private readonly hooks: SlotPoolHooks<T>,
    capacity: number,
  ) {
    this.capacity = Math.max(0, Math.floor(capacity));
  }

  /** Slots made so far (never more than the capacity). */
  get createdCount(): number {
    return this.slots.length;
  }

  get activeCount(): number {
    return this.byId.size;
  }

  has(id: string): boolean {
    return this.byId.has(id);
  }

  get(id: string): T | undefined {
    return this.byId.get(id)?.item;
  }

  /** Calls `visit` for each avatar that holds a slot. Allocates nothing. */
  forEachActive(visit: (id: string, item: T) => void): void {
    this.byId.forEach((slot, id) => visit(id, slot.item));
  }

  /** Every slot made so far, free or not. */
  forEachSlot(visit: (item: T, id: string | null) => void): void {
    for (const slot of this.slots) visit(slot.item, slot.id);
  }

  /**
   * Makes `ids` the avatars that hold a slot. Ids that already hold one keep it, ids that left give
   * theirs back, new ids take a free slot (made now if the pool has not reached its capacity).
   * Ids beyond the capacity get nothing.
   */
  assign(ids: readonly string[]): void {
    const wanted = new Set<string>();
    for (const id of ids) {
      if (wanted.size >= this.capacity) break;
      wanted.add(id);
    }
    for (const id of [...this.byId.keys()]) {
      if (!wanted.has(id)) this.release(id);
    }
    for (const id of wanted) {
      if (this.byId.has(id)) continue;
      const slot = this.freeSlot();
      if (!slot) break;
      slot.id = id;
      this.byId.set(id, slot);
      this.hooks.onAssign?.(slot.item, id);
    }
  }

  /** Changes how many slots may exist. Shrinking frees the extra slots (and their avatars). */
  setCapacity(capacity: number): void {
    this.capacity = Math.max(0, Math.floor(capacity));
    while (this.slots.length > this.capacity) {
      // Prefer dropping a free slot; an occupied one only when every slot is occupied.
      let index = this.slots.length - 1;
      while (index > 0 && this.slots[index]!.id !== null) index -= 1;
      if (this.slots[index]!.id !== null) index = this.slots.length - 1;
      const [slot] = this.slots.splice(index, 1);
      if (!slot) break;
      if (slot.id !== null) {
        this.byId.delete(slot.id);
        this.hooks.onRelease?.(slot.item, slot.id);
        slot.id = null;
      }
      this.hooks.destroy(slot.item);
    }
  }

  /** Every avatar gives its slot back (a disconnect). The slots stay made, ready for the next room. */
  clear(): void {
    for (const id of [...this.byId.keys()]) this.release(id);
  }

  /** Clears the pool and frees every slot. The pool can be used again; it makes slots again lazily. */
  dispose(): void {
    this.clear();
    for (const slot of this.slots) this.hooks.destroy(slot.item);
    this.slots = [];
  }

  private release(id: string): void {
    const slot = this.byId.get(id);
    if (!slot) return;
    this.byId.delete(id);
    slot.id = null;
    this.hooks.onRelease?.(slot.item, id);
  }

  private freeSlot(): Slot<T> | undefined {
    const free = this.slots.find((slot) => slot.id === null);
    if (free) return free;
    if (this.slots.length >= this.capacity) return undefined;
    const slot: Slot<T> = { id: null, item: this.hooks.create() };
    this.slots.push(slot);
    return slot;
  }
}
