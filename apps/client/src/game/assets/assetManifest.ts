import {
  EMPTY_ASSET_MANIFEST,
  parseAssetManifest,
  type AssetEntry,
  type AssetManifest,
} from "@church/shared";
import { initialAssetNames, useAssetStore } from "../../stores/assetStore";

// Reads `public/assets/manifest.json` (written by the asset pipeline, Spec 33). This is the only
// entry point to the models: it is same-origin, never throws, and a missing entry means "draw the
// grey-box". Only the asset loaders fetch files (invariant 5).

export const MANIFEST_URL = "/assets/manifest.json";
const MANIFEST_TIMEOUT_MS = 8000;
/** If an `initial` asset never settles (a stuck download), the first screen stops waiting. */
export const INITIAL_ASSET_TIMEOUT_MS = 20000;

const warned = new Set<string>();

/** One `console.warn` per key per session, with the asset name in it. */
export function warnOnce(key: string, message: string): void {
  if (warned.has(key)) return;
  warned.add(key);
  console.warn(`[assets] ${message}`);
}

export function resetWarnings(): void {
  warned.clear();
}

export function assetEntry(manifest: AssetManifest | null, name: string): AssetEntry | undefined {
  return manifest?.assets[name];
}

type FetchLike = (
  url: string,
  init?: { signal?: AbortSignal },
) => Promise<{
  ok: boolean;
  json: () => Promise<unknown>;
}>;

/** Fetches and parses the manifest. Every failure (network, 404, HTML, bad JSON) is the empty manifest. */
export async function fetchAssetManifest(
  fetchFn: FetchLike = (url, init) => fetch(url, init),
  url: string = MANIFEST_URL,
): Promise<{ manifest: AssetManifest; found: boolean }> {
  try {
    const signal =
      typeof AbortSignal !== "undefined" && "timeout" in AbortSignal
        ? AbortSignal.timeout(MANIFEST_TIMEOUT_MS)
        : undefined;
    const response = await fetchFn(url, { signal });
    if (!response.ok) return { manifest: EMPTY_ASSET_MANIFEST, found: false };
    const manifest = parseAssetManifest(await response.json());
    return { manifest, found: manifest !== EMPTY_ASSET_MANIFEST };
  } catch {
    return { manifest: EMPTY_ASSET_MANIFEST, found: false };
  }
}

let started: Promise<void> | null = null;

/** Loads the manifest into the store once. Safe to call from every mount. */
export function loadAssetManifest(
  fetchFn?: FetchLike,
  setTimer: (callback: () => void, ms: number) => unknown = (callback, ms) =>
    setTimeout(callback, ms),
): Promise<void> {
  started ??= (async () => {
    const { manifest, found } = await fetchAssetManifest(fetchFn);
    if (!found) warnOnce("manifest", "no usable asset manifest, drawing the grey-box church");
    useAssetStore.getState().setManifest(manifest);
    const initial = initialAssetNames(manifest);
    if (initial.length > 0) {
      setTimer(() => {
        for (const name of initial) {
          if (useAssetStore.getState().settled[name] === undefined) {
            warnOnce(`timeout:${name}`, `${name} did not load in time, drawing the grey-box`);
            useAssetStore.getState().markSettled(name, "fallback");
          }
        }
      }, INITIAL_ASSET_TIMEOUT_MS);
    }
  })();
  return started;
}

/** For tests: forget that the manifest was requested. */
export function resetManifestLoad(): void {
  started = null;
}
