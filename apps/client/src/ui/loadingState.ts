/**
 * Whether the loading screen shows. `assetsPending` is true while the courtyard model (the
 * `initial` asset group, Spec 30) is still loading; streamed areas never keep it up.
 */
export function isLoadingVisible(
  ready: boolean,
  active: boolean,
  progress: number,
  assetsPending = false,
): boolean {
  return !ready || assetsPending || (active && progress < 100);
}
