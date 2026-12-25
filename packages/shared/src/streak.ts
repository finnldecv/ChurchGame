/**
 * Consecutive visit days ending `today`, or yesterday when today has no visit yet; else 0 (Spec 51).
 * Days are UTC day numbers (`utcDayNumber`), in any order.
 */
export function streakFor(days: readonly number[], today: number): number {
  const visited = new Set(days);
  let day = visited.has(today) ? today : today - 1;
  let streak = 0;
  while (visited.has(day)) {
    streak += 1;
    day -= 1;
  }
  return streak;
}
