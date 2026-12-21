import { Matrix4, Mesh, Object3D, BoxGeometry, MeshStandardMaterial, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { collectModelParts, writePlacementMatrices } from "./instanceMatrices";

function recorder() {
  const matrices: Matrix4[] = [];
  return { matrices, setMatrixAt: (i: number, m: Matrix4) => (matrices[i] = m.clone()) };
}

const at = (m: Matrix4) => new Vector3().setFromMatrixPosition(m);

describe("writePlacementMatrices", () => {
  it("puts each copy at its placement, with the part's own offset", () => {
    const target = recorder();
    const part = new Matrix4().makeTranslation(0, 0.5, 0);
    writePlacementMatrices(
      target,
      [
        { x: 4, z: -24, rotY: 0 },
        { x: -4, z: -26.2, rotY: 0 },
      ],
      part,
    );
    expect(at(target.matrices[0]!).toArray()).toEqual([4, 0.5, -24]);
    expect(at(target.matrices[1]!).toArray()).toEqual([-4, 0.5, -26.2]);
  });

  it("turns the part offset with the placement (rotY as in three.js)", () => {
    const target = recorder();
    // A part 1 m in front (+z) of the pivot, on a copy that faces east (rotY = pi/2): +z becomes +x.
    writePlacementMatrices(
      target,
      [{ x: 10, z: 0, rotY: Math.PI / 2 }],
      new Matrix4().makeTranslation(0, 0, 1),
    );
    const p = at(target.matrices[0]!);
    expect(p.x).toBeCloseTo(11);
    expect(p.z).toBeCloseTo(0);
  });

  it("writes nothing for no placements and honors y", () => {
    const target = recorder();
    writePlacementMatrices(target, [], new Matrix4());
    expect(target.matrices).toHaveLength(0);
    writePlacementMatrices(target, [{ x: 0, y: 2, z: 0, rotY: 0 }], new Matrix4());
    expect(at(target.matrices[0]!).y).toBe(2);
  });
});

describe("collectModelParts", () => {
  it("lists visible meshes with their matrix relative to the root, and skips hidden ones", () => {
    const root = new Object3D();
    const shown = new Mesh(new BoxGeometry(), new MeshStandardMaterial());
    shown.name = "seat";
    shown.position.set(0, 0.45, 0);
    const hidden = new Mesh(new BoxGeometry(), new MeshStandardMaterial());
    hidden.name = "pew_collider";
    hidden.visible = false;
    root.add(shown, hidden);
    root.position.set(100, 0, 100); // the root's own place must not leak into the parts
    const parts = collectModelParts(root);
    expect(parts.map((p) => p.name)).toEqual(["seat"]);
    expect(at(parts[0]!.matrix).toArray()).toEqual([0, 0.45, 0]);
  });
});
