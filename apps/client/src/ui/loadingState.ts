export function isLoadingVisible(ready: boolean, active: boolean, progress: number): boolean {
  return !ready || (active && progress < 100);
}
