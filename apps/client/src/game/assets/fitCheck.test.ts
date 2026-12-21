import {
  BENCHES,
  CANDLE_STAND,
  PEWS,
  PRAYER_WALL,
  SEAT_SURFACE_HEIGHT,
  WELCOME_BOARD,
  WORLD_AREAS,
} from "@church/shared";
import { describe, expect, it } from "vitest";
import { buildBoxGlb } from "./glbFixture";
import { checkAssetFit, modelBounds, nodeHeight, parseGlb } from "./fitCheck";

const pew = PEWS[0]!;
const messages = (asset: string, bytes: Uint8Array) =>
  checkAssetFit(asset, bytes).map((p) => p.message);

function areaGlb(area: keyof typeof WORLD_AREAS, grow = 0) {
  const r = WORLD_AREAS[area];
  return buildBoxGlb({
    name: "floor",
    size: [r.maxX - r.minX + grow, 0.04, r.maxZ - r.minZ + grow],
    center: [0, 0.02, 0],
  });
}

describe("parseGlb and modelBounds", () => {
  it("reads the bounds of a box", () => {
    const parsed = parseGlb(buildBoxGlb({ size: [2, 1, 4], center: [1, 0.5, 0] }));
    const bounds = modelBounds(parsed)!;
    expect(bounds.min).toEqual([0, 0, -2]);
    expect(bounds.max).toEqual([2, 1, 2]);
  });

  it("leaves a *_collider mesh out of the bounds", () => {
    const glb = buildBoxGlb({
      size: [1, 1, 1],
      extraBoxes: [{ name: "wall_collider", size: [50, 50, 50], center: [0, 0, 0] }],
    });
    expect(modelBounds(parseGlb(glb))!.max[0]).toBe(0.5);
  });

  it("finds a named node's height", () => {
    const parsed = parseGlb(
      buildBoxGlb({ nodes: [{ name: "seat_surface", translation: [0, 0.45, 0] }] }),
    );
    expect(nodeHeight(parsed, "seat_surface")).toBeCloseTo(0.45);
    expect(nodeHeight(parsed, "nothing")).toBeUndefined();
  });

  it("refuses bytes that are not a GLB without crashing the check", () => {
    expect(() => parseGlb(new Uint8Array(40))).toThrow();
    expect(messages("prop-pew", new Uint8Array(40))[0]).toMatch(/not a GLB/);
    expect(messages("prop-pew", new Uint8Array(3))[0]).toMatch(/too short/);
  });
});

describe("checkAssetFit: areas", () => {
  it.each(["courtyard", "nave", "chapel", "garden"] as const)(
    "accepts an exact %s floor",
    (area) => {
      expect(messages(`area-${area}`, areaGlb(area))).toEqual([]);
    },
  );

  it("accepts a floor 4 cm too big and rejects one 20 cm too big", () => {
    expect(messages("area-nave", areaGlb("nave", 0.04))).toEqual([]);
    expect(messages("area-nave", areaGlb("nave", 0.4)).length).toBeGreaterThan(0);
  });

  it("rejects a model that is the wrong area", () => {
    expect(messages("area-nave", areaGlb("courtyard")).length).toBeGreaterThan(0);
  });

  it("rejects walls that reach far outside the area", () => {
    const r = WORLD_AREAS.chapel;
    const glb = buildBoxGlb({
      name: "floor",
      size: [r.maxX - r.minX, 0.04, r.maxZ - r.minZ],
      center: [0, 0.02, 0],
      extraBoxes: [{ name: "wall", size: [1, 4, 1], center: [(r.maxX - r.minX) / 2 + 1, 2, 0] }],
    });
    expect(messages("area-chapel", glb).join(" ")).toMatch(/outside the area/);
  });
});

describe("checkAssetFit: props", () => {
  const goodPew = () =>
    buildBoxGlb({
      size: [pew.halfWidth * 2, 1, pew.halfDepth * 2],
      center: [0, 0.5, 0],
      nodes: [{ name: "seat_surface", translation: [0, SEAT_SURFACE_HEIGHT, 0] }],
    });

  it("accepts a pew that matches the footprint and the seat height", () => {
    expect(messages("prop-pew", goodPew())).toEqual([]);
  });

  it("rejects a pew whose seat height is off", () => {
    const glb = buildBoxGlb({
      size: [pew.halfWidth * 2, 1, pew.halfDepth * 2],
      center: [0, 0.5, 0],
      nodes: [{ name: "seat_surface", translation: [0, 0.6, 0] }],
    });
    expect(messages("prop-pew", glb).join(" ")).toMatch(/seat surface/);
  });

  it("rejects a pew with no seat_surface node", () => {
    const glb = buildBoxGlb({
      size: [pew.halfWidth * 2, 1, pew.halfDepth * 2],
      center: [0, 0.5, 0],
    });
    expect(messages("prop-pew", glb).join(" ")).toMatch(/seat_surface/);
  });

  it("rejects a pew that is too wide or off its pivot", () => {
    const wide = buildBoxGlb({
      size: [pew.halfWidth * 2 + 0.5, 1, pew.halfDepth * 2],
      center: [0, 0.5, 0],
      nodes: [{ name: "seat_surface", translation: [0, SEAT_SURFACE_HEIGHT, 0] }],
    });
    expect(messages("prop-pew", wide).join(" ")).toMatch(/half width/);
    const moved = buildBoxGlb({
      size: [pew.halfWidth * 2, 1, pew.halfDepth * 2],
      center: [1, 0.5, 0],
      nodes: [{ name: "seat_surface", translation: [0, SEAT_SURFACE_HEIGHT, 0] }],
    });
    expect(messages("prop-pew", moved).join(" ")).toMatch(/pivot/);
  });

  it("rejects a prop sunk below the floor", () => {
    const glb = buildBoxGlb({ size: [2, 2, 0.2], center: [0, 0, 0] });
    expect(messages("prop-welcome-board", glb).join(" ")).toMatch(/floor/);
  });

  it.each([
    ["prop-bench", BENCHES[0]!, true],
    ["prop-candle-stand", CANDLE_STAND, false],
    ["prop-welcome-board", WELCOME_BOARD, false],
    ["prop-prayer-wall", PRAYER_WALL, false],
  ] as const)("accepts a matching %s", (asset, box, seated) => {
    const glb = buildBoxGlb({
      size: [box.halfWidth * 2, 1, box.halfDepth * 2],
      center: [0, 0.5, 0],
      nodes: seated ? [{ name: "seat_surface", translation: [0, SEAT_SURFACE_HEIGHT, 0] }] : [],
    });
    expect(messages(asset, glb)).toEqual([]);
  });
});

describe("checkAssetFit: other", () => {
  it("checks the pivot of a decor model and the footprint of a cuboid one", () => {
    expect(messages("decor-tree", buildBoxGlb({ size: [3, 4, 3], center: [0, 2, 0] }))).toEqual([]);
    expect(
      messages("decor-tree", buildBoxGlb({ size: [3, 4, 3], center: [2, 2, 0] })).join(" "),
    ).toMatch(/pivot/);
    expect(
      messages("decor-altar", buildBoxGlb({ size: [2.8, 0.95, 1.2], center: [0, 0.475, 0] })),
    ).toEqual([]);
    expect(
      messages("decor-altar", buildBoxGlb({ size: [5, 0.95, 1.2], center: [0, 0.475, 0] })).length,
    ).toBeGreaterThan(0);
  });

  it("does not judge assets it has no layout for", () => {
    expect(messages("fx-candle-glow", buildBoxGlb())).toEqual([]);
  });

  it("holds the avatar to its contract: skinned mesh, clips, height and feet", () => {
    // A plain box: not skinned, no clips, 1 m tall and centered on the origin.
    const found = messages(
      "avatar-base",
      buildBoxGlb({ size: [0.5, 1.4, 0.4], center: [0, 0.7, 0] }),
    );
    expect(found.join("|")).toContain("exactly one skinned mesh");
    expect(found.join("|")).toContain(
      "missing animation clips: idle, walk, run, sit, kneel, pray, wave, bow",
    );
    expect(found.join("|")).not.toContain("tall");
    expect(found.join("|")).not.toContain("feet");
    const wrong = messages(
      "avatar-base",
      buildBoxGlb({ size: [0.5, 2.5, 0.4], center: [0, 0, 0] }),
    ).join("|");
    expect(wrong).toContain("2.50 m tall");
    expect(wrong).toContain("feet are not at y = 0");
  });
});
