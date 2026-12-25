// The town kit paints every piece from one colormap image, so its colors have no names. These
// anchors give them names (Spec 43: every source color maps to a swatch, an unknown one fails).

const FAMILIES: Readonly<Record<string, readonly string[]>> = {
  townWood: ["#b87758", "#be7c5d", "#cc8665", "#d38c6a"],
  townStone: [
    "#8d93b1",
    "#949bb9",
    "#9da4c4",
    "#a7aed1",
    "#adb5d9",
    "#b6bfe5",
    "#bdc6ee",
    "#c1c1d8",
    "#f8f8fb",
  ],
  townStoneDark: ["#5a6078", "#656b82", "#71768d", "#7d829c", "#868ca8"],
  townLeaf: [
    "#35946f",
    "#389871",
    "#45a087",
    "#46ab7c",
    "#4aa78e",
    "#4eb583",
    "#5abaa4",
    "#61c3ae",
  ],
};

/** How far (RGB distance) a sampled color may be from an anchor and still belong to it. */
const TOLERANCE = 18;

const rgb = (hex: string) => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));

/** The family of a sampled colormap color, or null when it is not a color we know. */
export function colorFamily(sample: readonly number[]): string | null {
  let best: string | null = null;
  let bestDistance = TOLERANCE;
  for (const [family, anchors] of Object.entries(FAMILIES)) {
    for (const anchor of anchors) {
      const distance = Math.hypot(...rgb(anchor).map((v, i) => v - sample[i]!));
      if (distance <= bestDistance) {
        best = family;
        bestDistance = distance;
      }
    }
  }
  return best;
}

export function toHex(sample: readonly number[]): string {
  return `#${sample.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}
