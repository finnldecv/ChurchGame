import type { AssetManifest } from "@church/shared";
import { create } from "zustand";

export type AssetOutcome = "loaded" | "fallback";

interface AssetState {
  /** Null until the manifest request has finished (it may then be the empty manifest). */
  manifest: AssetManifest | null;
  /** How each asset ended: drawn from its model, or from the grey-box. */
  settled: Readonly<Record<string, AssetOutcome>>;
  /** Streamed assets the scheduler has let start loading. */
  released: Readonly<Record<string, true>>;
  setManifest: (manifest: AssetManifest) => void;
  markSettled: (name: string, outcome: AssetOutcome) => void;
  release: (name: string) => void;
}

export const useAssetStore = create<AssetState>((set) => ({
  manifest: null,
  settled: {},
  released: {},
  setManifest: (manifest) => set({ manifest }),
  markSettled: (name, outcome) =>
    set((state) =>
      state.settled[name] === outcome ? state : { settled: { ...state.settled, [name]: outcome } },
    ),
  release: (name) =>
    set((state) =>
      state.released[name] ? state : { released: { ...state.released, [name]: true } },
    ),
}));

export function resetAssetStore(manifest: AssetManifest | null = null): void {
  useAssetStore.setState({ manifest, settled: {}, released: {} });
}

/** Names of the assets the first screen waits for (group `initial`). */
export function initialAssetNames(manifest: AssetManifest): string[] {
  return Object.entries(manifest.assets)
    .filter(([, entry]) => entry.group === "initial")
    .map(([name]) => name);
}

/**
 * True while the loading screen must stay: the manifest is unknown, or an `initial` asset (the
 * courtyard) has not ended as a model or as a fallback. Streamed assets never count (Spec 30).
 */
export function isInitialAssetPending(
  manifest: AssetManifest | null,
  settled: Readonly<Record<string, AssetOutcome>>,
): boolean {
  if (!manifest) return true;
  return initialAssetNames(manifest).some((name) => settled[name] === undefined);
}
