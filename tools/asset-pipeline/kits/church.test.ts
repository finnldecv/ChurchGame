import { PLAYER_HEIGHT, WORLD_AREAS, type Rect } from "@church/shared";
import { describe, expect, it } from "vitest";
import { checkAssetFit } from "../../../apps/client/src/game/assets/fitCheck";
import {
  CHURCH_WALL_HEIGHT,
  DOOR_WIDTH,
  WALL_HEIGHT,
} from "../../../apps/client/src/game/scenes/sceneConstants";
import { CLASS_LIMITS } from "../classes";
import { planAsset } from "../plan";
import { reportGlb } from "../report";
import { convertRecipe, createKitIo, KITS_DIR } from "./convert";
import { RECIPES } from "./recipes";
import type { Recipe } from "./types";

// Spec 45: the church models on the real kit pieces.

function recipeOf(name: string): Recipe {
  const found = RECIPES.find((recipe) => planAsset(recipe.output).name === name);
  if (!found) throw new Error(`no recipe for ${name}`);
  return found;
}

type Point = [number, number, number];

async function points(name: string): Promise<Point[]> {
  const io = createKitIo();
  const document = await io.readBinary(await convertRecipe(recipeOf(name), KITS_DIR));
  return document
    .getRoot()
    .listMeshes()
    .flatMap((mesh) => mesh.listPrimitives())
    .flatMap((primitive) => {
      const position = primitive.getAttribute("POSITION")!;
      return Array.from(
        { length: position.getCount() },
        (_, i) => position.getElement(i, [0, 0, 0]) as Point,
      );
    });
}

describe.each(["area-nave", "area-chapel", "decor-altar"])("%s", (name) => {
  it("fits the shared layout and its class budget", async () => {
    const plan = planAsset(recipeOf(name).output);
    const bytes = await convertRecipe(recipeOf(name), KITS_DIR);
    expect(checkAssetFit(name, bytes)).toEqual([]);
    const report = reportGlb(bytes);
    expect(report.triangles).toBeLessThanOrEqual(CLASS_LIMITS[plan.assetClass].maxTriangles);
    expect(report.materials).toBe(1);
  });
});

/** Every doorway, in the coordinates of the model that draws its wall. */
const doorways = [
  { name: "area-courtyard", rect: WORLD_AREAS.courtyard, x: 0, z: -15, along: "x" },
  { name: "area-nave", rect: WORLD_AREAS.nave, x: 10, z: -34, along: "z" },
] as const;

describe.each(doorways)("the doorway of $name", ({ name, rect, x, z, along }) => {
  const origin = (r: Rect) => [(r.minX + r.maxX) / 2, (r.minZ + r.maxZ) / 2] as const;

  it("is clear for the player, with an arch above", async () => {
    const [ox, oz] = origin(rect);
    const inside = (await points(name)).filter(([px, , pz]) => {
      const off = along === "x" ? px + ox - x : pz + oz - z;
      const across = along === "x" ? pz + oz - z : px + ox - x;
      return Math.abs(off) < DOOR_WIDTH / 2 - 0.2 && Math.abs(across) < 0.5;
    });
    const above = inside.filter(([, y]) => y > 0.05);
    expect(above.length).toBeGreaterThan(0);
    expect(Math.min(...above.map(([, y]) => y))).toBeGreaterThanOrEqual(2.6 - 1e-6);
    expect(2.6).toBeGreaterThan(PLAYER_HEIGHT);
  });
});

describe("church walls", () => {
  it.each(["area-nave", "area-chapel"])("%s is as tall as the walls", async (name) => {
    const top = Math.max(...(await points(name)).map(([, y]) => y));
    // Nothing may stick up through the roof (Spec 47).
    expect(top).toBeCloseTo(CHURCH_WALL_HEIGHT, 2);
  });

  it("leaves the gable to the roof", async () => {
    const top = Math.max(...(await points("area-courtyard")).map(([, y]) => y));
    expect(top).toBeLessThanOrEqual(CHURCH_WALL_HEIGHT + 0.001);
  });

  it("keeps the courtyard wings at the lower height", async () => {
    // Local x beyond the nave corner pillars: only the wings, their end pillars and low hedges.
    const wings = (await points("area-courtyard")).filter(([x]) => Math.abs(x) > 10.5);
    const top = Math.max(...wings.map(([, y]) => y));
    expect(top).toBeCloseTo(WALL_HEIGHT + 0.2, 2);
  });

  it.each(doorways)("closes the wall above the arch of $name", async ({ name, rect, x, z }) => {
    const ox = (rect.minX + rect.maxX) / 2;
    const oz = (rect.minZ + rect.maxZ) / 2;
    const over = (await points(name)).filter(
      ([px, y, pz]) => Math.hypot(px + ox - x, pz + oz - z) < DOOR_WIDTH / 2 && y > WALL_HEIGHT,
    );
    expect(Math.max(...over.map(([, y]) => y))).toBeGreaterThanOrEqual(CHURCH_WALL_HEIGHT);
  });
});
