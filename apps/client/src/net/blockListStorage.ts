import { z } from "zod";
import { BLOCK_LIST_MAX, BLOCK_LIST_STORAGE_KEY, BLOCK_MODES, userKeySchema } from "@church/shared";

/** One saved entry. `name` is the last name seen, shown in the Safety tab only. */
export const savedBlockEntrySchema = z.object({
  key: userKeySchema,
  name: z.string().max(60),
  mode: z.enum(BLOCK_MODES),
  at: z.number().finite(),
});

export type SavedBlockEntry = z.infer<typeof savedBlockEntrySchema>;

const envelopeSchema = z.object({ v: z.literal(1), entries: z.array(z.unknown()) });

type ListStorage = Pick<Storage, "getItem" | "setItem">;

function defaultStorage(): ListStorage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined; // storage blocked (privacy settings)
  }
}

/**
 * The saved list. Anything wrong with the data (missing, garbage, another version) gives an
 * empty list and never throws; a single bad entry is dropped on its own, duplicates are
 * merged, and a list over the maximum is cut.
 */
export function readBlockList(
  storage: ListStorage | undefined = defaultStorage(),
): SavedBlockEntry[] {
  try {
    const raw = storage?.getItem(BLOCK_LIST_STORAGE_KEY);
    if (raw == null) return [];
    const envelope = envelopeSchema.safeParse(JSON.parse(raw));
    if (!envelope.success) return [];
    const seen = new Set<string>();
    const result: SavedBlockEntry[] = [];
    for (const item of envelope.data.entries) {
      const entry = savedBlockEntrySchema.safeParse(item);
      if (!entry.success || seen.has(entry.data.key)) continue;
      seen.add(entry.data.key);
      result.push(entry.data);
      if (result.length >= BLOCK_LIST_MAX) break;
    }
    return result;
  } catch {
    return [];
  }
}

/** Saves the list. Failure (storage full or blocked) is silent: the list lasts for this visit. */
export function writeBlockList(
  entries: readonly SavedBlockEntry[],
  storage: ListStorage | undefined = defaultStorage(),
): void {
  try {
    storage?.setItem(BLOCK_LIST_STORAGE_KEY, JSON.stringify({ v: 1, entries }));
  } catch {
    // ignore
  }
}
