import { z } from "zod";
import { BLOCK_LIST_MAX } from "./constants";

/** Mute: you stop getting their chat. Block: mute, and you stop seeing each other at all. */
export const BLOCK_MODES = ["mute", "block"] as const;
export type BlockMode = (typeof BLOCK_MODES)[number];

/** A `Player.userKey`: 22 base64url characters. A pseudonym, stable across sessions. */
export const userKeySchema = z.string().regex(/^[A-Za-z0-9_-]{22}$/);

export const blockEntrySchema = z.object({
  key: userKeySchema,
  mode: z.enum(BLOCK_MODES),
});

export type BlockEntry = z.infer<typeof blockEntrySchema>;

/** A block list as the server and the helpers below hold it: user key → mode. */
export type BlockMap = ReadonlyMap<string, BlockMode>;

/** One side of a pair: a player's own key and the list they sent. */
export interface BlockParty {
  key: string;
  list: BlockMap;
}

/**
 * Turns whatever a client sent into a clean list: bad entries dropped, the player's own key
 * dropped, duplicates merged (`block` wins over `mute`), cut at `BLOCK_LIST_MAX`.
 */
export function sanitizeBlockEntries(
  raw: readonly unknown[],
  ownKey: string,
): Map<string, BlockMode> {
  const result = new Map<string, BlockMode>();
  for (const item of raw) {
    const parsed = blockEntrySchema.safeParse(item);
    if (!parsed.success) continue;
    const { key, mode } = parsed.data;
    if (key === ownKey) continue;
    const existing = result.get(key);
    if (existing === "block") continue;
    if (existing === undefined && result.size >= BLOCK_LIST_MAX) continue;
    result.set(key, mode);
  }
  return result;
}

/**
 * Whether `recipient` may receive chat from `sender`. Not if the recipient muted or blocked
 * the sender (any mode), nor if the sender blocked the recipient. A player always hears
 * themselves, and two tabs of one guest (same key) hear each other.
 */
export function canReceiveChat(recipient: BlockParty, sender: BlockParty): boolean {
  if (recipient.key === sender.key) return true;
  if (recipient.list.has(sender.key)) return false;
  return sender.list.get(recipient.key) !== "block";
}

/** Whether either side blocked the other, so they must not see each other's avatar. */
export function isHiddenBetween(a: BlockParty, b: BlockParty): boolean {
  if (a.key === b.key) return false;
  return a.list.get(b.key) === "block" || b.list.get(a.key) === "block";
}
