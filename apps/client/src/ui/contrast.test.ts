import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { blend, contrastRatio, hexToRgb, PALETTE, type PaletteName } from "../game/scenes/palette";

// Contrast audit of the UI tokens (Spec 29, WCAG 2.x AA: 4.5:1 text, 3:1 large text and UI parts).
// Token values are read from theme.css, so a change there is audited too. The ratios are recorded
// in `context/art-style-guide.md` section 11. A failing pair is a PROPOSAL (listed in
// `PROPOSED_FIXES`), not a silent change: the tokens belong to `ui-context.md`.

const css = readFileSync(new URL("../styles/theme.css", import.meta.url), "utf8");

type Rgb = readonly [number, number, number];

function token(name: string): string {
  const match = new RegExp(`--${name}:\\s*([^;]+);`).exec(css);
  if (!match?.[1]) throw new Error(`Token --${name} not found in theme.css`);
  return match[1].trim();
}

function rgbOf(name: string): Rgb {
  return hexToRgb(token(name));
}

/** `rgba(r, g, b, a)` to channels and alpha. */
function rgba(value: string): { rgb: Rgb; alpha: number } {
  const match = /rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)/.exec(value);
  if (!match) throw new Error(`Not an rgba color: ${value}`);
  return { rgb: [Number(match[1]), Number(match[2]), Number(match[3])], alpha: Number(match[4]) };
}

const AA = 4.5;
const AA_LARGE = 3;

interface Pair {
  id: string;
  ratio: number;
  /** 4.5 for body text, 3 for large text and non-text UI parts. */
  required: number;
}

const hud = rgba(token("bg-hud"));
const pillOver = (backdrop: string): Rgb => blend(hud.rgb, hud.alpha, hexToRgb(backdrop));

function pair(id: string, a: Rgb, b: Rgb, required: number): Pair {
  return { id, ratio: contrastRatio(a, b), required };
}

const PAIRS: Pair[] = [
  pair("text-primary on bg-surface", rgbOf("text-primary"), rgbOf("bg-surface"), AA),
  pair("text-primary on bg-surface-muted", rgbOf("text-primary"), rgbOf("bg-surface-muted"), AA),
  pair("text-muted on bg-surface", rgbOf("text-muted"), rgbOf("bg-surface"), AA),
  pair("text-muted on bg-surface-muted", rgbOf("text-muted"), rgbOf("bg-surface-muted"), AA),
  pair("text-inverse on bg-base", rgbOf("text-inverse"), rgbOf("bg-base"), AA),
  pair("text-inverse on HUD pill over white", rgbOf("text-inverse"), pillOver("#FFFFFF"), AA),
  pair("text-inverse on HUD pill over sky", rgbOf("text-inverse"), pillOver(PALETTE.sky), AA),
  pair("text-inverse on HUD pill over black", rgbOf("text-inverse"), pillOver("#000000"), AA),
  pair("text-primary on accent-primary", rgbOf("text-primary"), rgbOf("accent-primary"), AA),
  pair(
    "text-primary on accent-primary-hover",
    rgbOf("text-primary"),
    rgbOf("accent-primary-hover"),
    AA,
  ),
  pair(
    "border-focus on bg-surface (non-text)",
    rgbOf("border-focus"),
    rgbOf("bg-surface"),
    AA_LARGE,
  ),
  pair("state-error on bg-surface", rgbOf("state-error"), rgbOf("bg-surface"), AA),
  pair("text-inverse on state-error (badge)", rgbOf("text-inverse"), rgbOf("state-error"), AA),
];

/** Pairs under their requirement. Proposals only: `ui-context.md` changes after the user agrees. */
const PROPOSED_FIXES = new Set<string>([
  "text-muted on bg-surface-muted",
  "text-inverse on HUD pill over white",
  "text-inverse on HUD pill over sky",
  "border-focus on bg-surface (non-text)",
]);

describe("UI token contrast (WCAG AA)", () => {
  it("prints the ratios (recorded in the art style guide)", () => {
    const table = PAIRS.map((p) => `${p.ratio.toFixed(2)}  need ${p.required}  ${p.id}`).join("\n");
    if (process.env.PRINT_CONTRAST) process.stdout.write(`\n${table}\n`);
    expect(PAIRS.length).toBeGreaterThan(0);
  });

  it("fails only on the pairs already proposed for a fix", () => {
    const failing = PAIRS.filter((p) => p.ratio < p.required).map((p) => p.id);
    expect(new Set(failing)).toEqual(PROPOSED_FIXES);
  });

  it("scene swatches that mirror a token match it", () => {
    const pairs: Array<[string, PaletteName]> = [
      ["accent-primary", "gold"],
      ["accent-secondary", "glassBlue"],
      ["accent-candle", "candleFlame"],
    ];
    for (const [tokenName, swatch] of pairs) {
      expect(token(tokenName).toUpperCase()).toBe(PALETTE[swatch]);
    }
  });
});
