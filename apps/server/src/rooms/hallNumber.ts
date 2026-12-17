/** The lowest positive integer that is not in `usedNumbers`. Order and duplicates do not matter. */
export function lowestFreeHall(usedNumbers: readonly number[]): number {
  const used = new Set(usedNumbers);
  let hall = 1;
  while (used.has(hall)) hall += 1;
  return hall;
}
