import { describe, expect, it } from "vitest";
import { BLOCK_LIST_MAX } from "./constants";
import {
  canReceiveChat,
  isHiddenBetween,
  sanitizeBlockEntries,
  userKeySchema,
  type BlockMode,
  type BlockParty,
} from "./blockList";

const key = (n: number) => String(n).padStart(22, "k");
const party = (k: string, list: Record<string, BlockMode> = {}): BlockParty => ({
  key: k,
  list: new Map(Object.entries(list)),
});
const A = key(1);
const B = key(2);
const C = key(3);

describe("userKeySchema", () => {
  it("accepts 22 url-safe characters only", () => {
    expect(userKeySchema.safeParse("abcDEF012_-abcDEF012_-").success).toBe(true);
    expect(userKeySchema.safeParse("short").success).toBe(false);
    expect(userKeySchema.safeParse("a".repeat(23)).success).toBe(false);
    expect(userKeySchema.safeParse("a".repeat(21) + "+").success).toBe(false);
  });
});

describe("sanitizeBlockEntries", () => {
  it("keeps good entries and drops bad keys, bad modes and junk", () => {
    const result = sanitizeBlockEntries(
      [{ key: B, mode: "mute" }, { key: "bad", mode: "mute" }, { key: C, mode: "ban" }, 7, null],
      A,
    );
    expect([...result]).toEqual([[B, "mute"]]);
  });

  it("ignores the player's own key", () => {
    expect(sanitizeBlockEntries([{ key: A, mode: "block" }], A).size).toBe(0);
  });

  it("keeps block over mute for a duplicate key, in either order", () => {
    expect(
      sanitizeBlockEntries(
        [
          { key: B, mode: "mute" },
          { key: B, mode: "block" },
        ],
        A,
      ).get(B),
    ).toBe("block");
    expect(
      sanitizeBlockEntries(
        [
          { key: B, mode: "block" },
          { key: B, mode: "mute" },
        ],
        A,
      ).get(B),
    ).toBe("block");
  });

  it("truncates at the maximum", () => {
    const entries = Array.from({ length: BLOCK_LIST_MAX + 20 }, (_, i) => ({
      key: key(100 + i),
      mode: "mute" as const,
    }));
    expect(sanitizeBlockEntries(entries, A).size).toBe(BLOCK_LIST_MAX);
  });
});

describe("canReceiveChat", () => {
  it("mute: the muter does not get chat, the muted still does", () => {
    const a = party(A, { [B]: "mute" });
    const b = party(B);
    expect(canReceiveChat(a, b)).toBe(false);
    expect(canReceiveChat(b, a)).toBe(true);
  });

  it("block: neither gets the other's chat", () => {
    const a = party(A, { [B]: "block" });
    const b = party(B);
    expect(canReceiveChat(a, b)).toBe(false);
    expect(canReceiveChat(b, a)).toBe(false);
  });

  it("a third player is unaffected, and an unknown key changes nothing", () => {
    const a = party(A, { [B]: "block" });
    const c = party(C);
    expect(canReceiveChat(c, a)).toBe(true);
    expect(canReceiveChat(a, c)).toBe(true);
  });

  it("a player always receives their own message", () => {
    const a = party(A, { [B]: "block" });
    expect(canReceiveChat(a, a)).toBe(true);
  });
});

describe("isHiddenBetween", () => {
  it("is true both ways for a block and false for a mute", () => {
    const blocker = party(A, { [B]: "block" });
    const blocked = party(B);
    expect(isHiddenBetween(blocker, blocked)).toBe(true);
    expect(isHiddenBetween(blocked, blocker)).toBe(true);
    expect(isHiddenBetween(party(A, { [B]: "mute" }), blocked)).toBe(false);
  });

  it("is false for the same key and for strangers", () => {
    expect(isHiddenBetween(party(A), party(A))).toBe(false);
    expect(isHiddenBetween(party(A), party(C))).toBe(false);
  });
});
