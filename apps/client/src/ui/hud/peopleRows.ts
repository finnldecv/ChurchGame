import type { BlockMode } from "@church/shared";

export interface PersonRow {
  id: string;
  name: string;
  userKey: string;
  mode: BlockMode | null;
}

interface Source {
  players: ReadonlyArray<{ id: string; name: string; userKey: string }>;
  ownUserKey: string;
  hiddenIds: ReadonlySet<string>;
  modes: ReadonlyMap<string, BlockMode>;
}

/**
 * Who the People panel lists. Not ourselves (a second tab of the same guest has our key), not a
 * player without a key, and not a hidden player we did not block: they blocked us, and a row
 * would only show that.
 */
export function peopleRows({ players, ownUserKey, hiddenIds, modes }: Source): PersonRow[] {
  const rows: PersonRow[] = [];
  for (const player of players) {
    if (!player.userKey || player.userKey === ownUserKey) continue;
    const mode = modes.get(player.userKey) ?? null;
    if (hiddenIds.has(player.id) && mode !== "block") continue;
    rows.push({ id: player.id, name: player.name, userKey: player.userKey, mode });
  }
  return rows.sort((a, b) => a.name.localeCompare(b.name));
}

export const MODE_LABEL: Record<BlockMode, string> = { mute: "Muted", block: "Blocked" };
