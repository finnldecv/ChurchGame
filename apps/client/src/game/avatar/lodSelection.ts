export interface LodCandidate {
  id: string;
  distanceSquared: number;
}

export interface LodOptions {
  /** How many avatars may be rigged. 0 or less selects none. */
  count: number;
  /** The ids rigged by the last selection. They get `hysteresis` meters of head start. */
  previous: ReadonlySet<string>;
  /** Meters of head start for a previously rigged avatar. */
  hysteresis: number;
  /** Never selected (blocked players). */
  hidden?: ReadonlySet<string>;
  /** Never selected: the local avatar is always rigged and does not use a pool slot. */
  localId?: string;
}

/**
 * The ids of the nearest `count` candidates, nearest first. A previously rigged avatar competes
 * with its distance reduced by `hysteresis`, so the choice does not flicker when two avatars are
 * about equally far. Hidden players and the local player are never chosen. Pure; runs a few times
 * a second, never per frame.
 */
export function selectRigged(candidates: readonly LodCandidate[], options: LodOptions): string[] {
  const { count, previous, hysteresis, hidden, localId } = options;
  if (count <= 0) return [];
  const scored: { id: string; score: number }[] = [];
  for (const candidate of candidates) {
    if (candidate.id === localId || hidden?.has(candidate.id)) continue;
    const distance = Math.sqrt(candidate.distanceSquared);
    scored.push({
      id: candidate.id,
      score: previous.has(candidate.id) ? distance - hysteresis : distance,
    });
  }
  scored.sort((a, b) => a.score - b.score || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return scored.slice(0, count).map((entry) => entry.id);
}
