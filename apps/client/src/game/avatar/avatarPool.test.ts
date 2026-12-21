import { describe, expect, it, vi } from "vitest";
import { SlotPool } from "./avatarPool";

function makePool(capacity: number) {
  let made = 0;
  const destroy = vi.fn();
  const onAssign = vi.fn();
  const onRelease = vi.fn();
  const pool = new SlotPool<{ n: number }>(
    { create: () => ({ n: ++made }), destroy, onAssign, onRelease },
    capacity,
  );
  return { pool, destroy, onAssign, onRelease, made: () => made };
}

describe("SlotPool", () => {
  it("makes slots lazily, one per avatar", () => {
    const { pool } = makePool(4);
    expect(pool.createdCount).toBe(0);
    pool.assign(["a", "b"]);
    expect(pool.createdCount).toBe(2);
    expect(pool.activeCount).toBe(2);
  });

  it("never makes more slots than the capacity", () => {
    const { pool } = makePool(2);
    pool.assign(["a", "b", "c", "d"]);
    expect(pool.createdCount).toBe(2);
    expect(pool.has("c")).toBe(false);
  });

  it("keeps the slot of an avatar that stays", () => {
    const { pool } = makePool(3);
    pool.assign(["a", "b"]);
    const slotA = pool.get("a");
    pool.assign(["b", "a", "c"]);
    expect(pool.get("a")).toBe(slotA);
  });

  it("reuses a freed slot for a new avatar and makes nothing after warm-up", () => {
    const { pool, made } = makePool(2);
    pool.assign(["a", "b"]);
    const warm = made();
    const slotA = pool.get("a");
    for (let i = 0; i < 20; i++) {
      pool.assign(["b", `new${i}`]);
      pool.assign(["a", "b"]);
    }
    expect(made()).toBe(warm);
    expect(pool.get("a")).toBeDefined();
    expect(slotA).toBeDefined();
  });

  it("calls the hooks when an avatar takes and gives back a slot", () => {
    const { pool, onAssign, onRelease } = makePool(2);
    pool.assign(["a"]);
    expect(onAssign).toHaveBeenCalledTimes(1);
    pool.assign([]);
    expect(onRelease).toHaveBeenCalledTimes(1);
    expect(pool.activeCount).toBe(0);
  });

  it("clear gives every slot back but keeps the slots", () => {
    const { pool, destroy } = makePool(3);
    pool.assign(["a", "b"]);
    pool.clear();
    expect(pool.activeCount).toBe(0);
    expect(pool.createdCount).toBe(2);
    expect(destroy).not.toHaveBeenCalled();
  });

  it("shrinks when the capacity drops, freeing free slots first", () => {
    const { pool, destroy } = makePool(4);
    pool.assign(["a", "b"]);
    pool.assign(["a"]);
    pool.setCapacity(1);
    expect(pool.createdCount).toBe(1);
    expect(destroy).toHaveBeenCalledTimes(1);
    expect(pool.has("a")).toBe(true);
  });

  it("drops an occupied slot only when every slot is occupied", () => {
    const { pool, onRelease } = makePool(3);
    pool.assign(["a", "b", "c"]);
    pool.setCapacity(2);
    expect(pool.createdCount).toBe(2);
    expect(pool.activeCount).toBe(2);
    expect(onRelease).toHaveBeenCalledTimes(1);
  });

  it("grows when the capacity rises", () => {
    const { pool } = makePool(1);
    pool.assign(["a", "b"]);
    expect(pool.createdCount).toBe(1);
    pool.setCapacity(2);
    pool.assign(["a", "b"]);
    expect(pool.createdCount).toBe(2);
  });

  it("dispose frees everything and can be used again", () => {
    const { pool, destroy } = makePool(2);
    pool.assign(["a", "b"]);
    pool.dispose();
    expect(destroy).toHaveBeenCalledTimes(2);
    expect(pool.createdCount).toBe(0);
    pool.assign(["c"]);
    expect(pool.createdCount).toBe(1);
  });

  it("visits only the active avatars", () => {
    const { pool } = makePool(3);
    pool.assign(["a", "b"]);
    pool.assign(["b"]);
    const seen: string[] = [];
    pool.forEachActive((id) => seen.push(id));
    expect(seen).toEqual(["b"]);
  });
});
