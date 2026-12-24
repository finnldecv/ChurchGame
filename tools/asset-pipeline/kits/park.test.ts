import { PLAYER_HEIGHT, WORLD_AREAS } from "@church/shared";
import { describe, expect, it } from "vitest";
import { checkAssetFit } from "../../../apps/client/src/game/assets/fitCheck";
import { DOOR_WIDTH, LOW_WALL_HEIGHT } from "../../../apps/client/src/game/scenes/sceneConstants";
import { CLASS_LIMITS } from "../classes";
import { planAsset } from "../plan";
import { reportGlb } from "../report";
import { convertRecipe, createKitIo, KITS_DIR } from "./convert";
import { RECIPES } from "./recipes";
import type { Recipe } from "./types";

// Spec 44: the park models on the real kit pieces.

const byName = new Map(RECIPES.map((recipe) => [planAsset(recipe.output).name, recipe]));

function recipeOf(name: string): Recipe {
  const found = byName.get(name);
  if (!found) throw new Error(`no recipe for ${name}`);
  return found;
}

type Point = [number, number, number];

/** The corners of each mesh of a model. */
async function meshes(name: string): Promise<Map<string, Point[]>> {
  const io = createKitIo();
  const document = await io.readBinary(await convertRecipe(recipeOf(name), KITS_DIR));
  const out = new Map<string, Point[]>();
  for (const mesh of document.getRoot().listMeshes()) {
    const points: Point[] = [];
    for (const primitive of mesh.listPrimitives()) {
      const position = primitive.getAttribute("POSITION")!;
      for (let i = 0; i < position.getCount(); i++) {
        points.push(position.getElement(i, [0, 0, 0]) as Point);
      }
    }
    out.set(mesh.getName(), points);
  }
  return out;
}

const all = async (name: string): Promise<Point[]> => [...(await meshes(name)).values()].flat();
const highest = (points: Point[]) => points.reduce((m, [, y]) => Math.max(m, y), 0);

const DECOR = [
  "decor-fountain",
  "decor-tree",
  "decor-lantern",
  "decor-planter",
  "decor-flower-bed",
];
const AREAS = ["area-courtyard", "area-garden"] as const;

describe.each([...DECOR, ...AREAS])("%s", (name) => {
  it("fits the shared layout and its class budget", async () => {
    const plan = planAsset(recipeOf(name).output);
    const bytes = await convertRecipe(recipeOf(name), KITS_DIR);
    expect(checkAssetFit(name, bytes)).toEqual([]);
    const report = reportGlb(bytes);
    expect(report.triangles).toBeLessThanOrEqual(CLASS_LIMITS[plan.assetClass].maxTriangles);
    expect(report.materials).toBe(1);
  });
});

describe("decor heights", () => {
  it.each([
    ["decor-fountain", 0.6, 0.9],
    ["decor-tree", 3.1, 3.3],
    ["decor-lantern", 2.1, 2.3],
    ["decor-planter", 0.5, 0.65],
    ["decor-flower-bed", 0.25, 0.36],
  ])("%s is between %d and %d m tall", async (name, low, top) => {
    const height = highest(await all(name));
    expect(height).toBeGreaterThanOrEqual(low);
    expect(height).toBeLessThanOrEqual(top);
  });

  it("keeps the tree crown above the player", async () => {
    const wide = (await all("decor-tree")).filter(([x, , z]) => Math.hypot(x, z) > 0.6);
    expect(Math.min(...wide.map(([, y]) => y))).toBeGreaterThan(PLAYER_HEIGHT);
  });
});

describe.each(AREAS)("%s layout", (name) => {
  const rect = WORLD_AREAS[name === "area-courtyard" ? "courtyard" : "garden"];
  const halfX = (rect.maxX - rect.minX) / 2;
  const halfZ = (rect.maxZ - rect.minZ) / 2;

  it("is a floor mesh and one other", async () => {
    const found = await meshes(name);
    expect([...found.keys()]).toEqual(["floor", name]);
  });

  it("is flat everywhere but along its edges", async () => {
    const inner = (await all(name)).filter(
      ([x, , z]) => halfX - Math.abs(x) > 0.75 && halfZ - Math.abs(z) > 0.75,
    );
    expect(inner.length).toBeGreaterThan(0);
    expect(highest(inner)).toBeLessThanOrEqual(0.05);
  });

  it("leaves the doorways open", async () => {
    // Both doorways of the courtyard and the one of the garden are centered at local x = 0.
    const edges = name === "area-courtyard" ? [-halfZ, halfZ] : [-halfZ];
    const points = await all(name);
    for (const edge of edges) {
      const blocking = points.filter(
        ([x, y, z]) =>
          Math.abs(x) < DOOR_WIDTH / 2 - 0.01 &&
          Math.abs(z - edge) < 0.75 &&
          y > 0.05 &&
          y < 2.6 - 1e-6,
      );
      expect(blocking).toEqual([]);
    }
  });

  it("has a hedge on the low wall lines, no higher or thicker than the wall", async () => {
    const west = (await all(name)).filter(
      ([x, y, z]) => x < -halfX + 0.23 && y > 1 && Math.abs(z) < halfZ - 1,
    );
    expect(highest(west)).toBeCloseTo(LOW_WALL_HEIGHT, 2);
    expect(Math.min(...west.map(([x]) => x))).toBeGreaterThanOrEqual(-halfX - 0.23);
  });
});
