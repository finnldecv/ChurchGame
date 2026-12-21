import type { AreaId } from "@church/shared";

// Manifest names (art guide section 6): kebab-case, prefixed by the asset class.

export function areaAssetName(area: AreaId): string {
  return `area-${area}`;
}

export const PROP_TYPES = ["pew", "bench", "candle-stand", "welcome-board", "prayer-wall"] as const;
export type PropType = (typeof PROP_TYPES)[number];

export function propAssetName(type: PropType): string {
  return `prop-${type}`;
}

export function decorAssetName(kind: string): string {
  return `decor-${kind}`;
}

/** The one rigged avatar model (art guide section 13). Outfits are separate files (Spec 32). */
export const AVATAR_ASSET_NAME = "avatar-base";
