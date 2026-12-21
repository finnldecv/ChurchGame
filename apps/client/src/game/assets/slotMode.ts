import type { AssetManifest } from "@church/shared";

/**
 * What a model slot draws right now:
 * - `pending`: the manifest has not arrived, so the fallback is drawn;
 * - `missing`: the manifest has no entry for the asset: the fallback is the permanent answer;
 * - `waiting`: a streamed asset the scheduler has not released yet: the fallback, for now;
 * - `model`: load and draw the model (the fallback shows while it downloads or if it fails).
 */
export type SlotMode = "pending" | "missing" | "waiting" | "model";

export function slotMode(
  manifest: AssetManifest | null,
  name: string,
  released: Readonly<Record<string, true>>,
): SlotMode {
  if (!manifest) return "pending";
  const entry = manifest.assets[name];
  if (!entry) return "missing";
  if (entry.group === "stream" && !released[name]) return "waiting";
  return "model";
}
