import { candleSlotLocal, SEAT_SURFACE_HEIGHT } from "@church/shared";
import { describe, expect, it } from "vitest";
import { checkAssetFit } from "../../../apps/client/src/game/assets/fitCheck";
import { STAND_TOP_Y } from "../../../apps/client/src/game/interactables/candleLayout";
import { CLASS_LIMITS } from "../classes";
import { planAsset } from "../plan";
import { reportGlb } from "../report";
import { convertRecipe, createKitIo, KITS_DIR } from "./convert";
import { RECIPES } from "./recipes";
import type { Recipe } from "./types";

// The real recipes on the real kit pieces in `assets-src/kits/`: every model fits the shared
// layout and its class budget before the pipeline ever sees it.

const byName = new Map(RECIPES.map((recipe) => [planAsset(recipe.output).name, recipe]));

function recipeOf(name: string): Recipe {
  const found = byName.get(name);
  if (!found) throw new Error(`no recipe for ${name}`);
  return found;
}

/** The corners of a model, as [x, y, z] triples. */
async function points(name: string): Promise<[number, number, number][]> {
  const io = createKitIo();
  const document = await io.readBinary(await convertRecipe(recipeOf(name), KITS_DIR));
  const out: [number, number, number][] = [];
  for (const mesh of document.getRoot().listMeshes()) {
    for (const primitive of mesh.listPrimitives()) {
      const position = primitive.getAttribute("POSITION")!;
      for (let i = 0; i < position.getCount(); i++) {
        out.push(position.getElement(i, [0, 0, 0]) as [number, number, number]);
      }
    }
  }
  return out;
}

const PROPS = [
  "prop-pew",
  "prop-bench",
  "prop-candle-stand",
  "prop-welcome-board",
  "prop-prayer-wall",
];

describe.each([...PROPS])("%s", (name) => {
  it("fits the shared layout and its class budget", async () => {
    const plan = planAsset(recipeOf(name).output);
    const bytes = await convertRecipe(recipeOf(name), KITS_DIR);
    expect(checkAssetFit(name, bytes)).toEqual([]);
    const report = reportGlb(bytes);
    expect(report.triangles).toBeLessThanOrEqual(CLASS_LIMITS[plan.assetClass].maxTriangles);
    expect(report.materials).toBe(1);
  });
});

describe("furniture details", () => {
  it.each(["prop-pew", "prop-bench"])("%s has its seat at the seat height", async (name) => {
    const top = (await points(name)).filter(([, y]) => Math.abs(y - SEAT_SURFACE_HEIGHT) < 0.005);
    const zs = top.map(([, , z]) => z);
    // A seat surface, not a rail: it covers most of the depth.
    expect(Math.max(...zs) - Math.min(...zs)).toBeGreaterThan(0.4);
  });

  it("has a holder top under every candle slot", async () => {
    const all = await points("prop-candle-stand");
    for (let i = 0; i < 12; i++) {
      const { u, v } = candleSlotLocal(i);
      expect(
        all.some(
          ([x, y, z]) =>
            Math.abs(x - u) < 0.09 && Math.abs(z - v) < 0.09 && Math.abs(y - STAND_TOP_Y) < 1e-4,
        ),
      ).toBe(true);
    }
    expect(Math.max(...all.map(([, y]) => y))).toBeCloseTo(STAND_TOP_Y);
  });
});
