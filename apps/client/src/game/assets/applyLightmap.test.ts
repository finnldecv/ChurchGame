import {
  BoxGeometry,
  BufferAttribute,
  Mesh,
  type Material,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  Texture,
} from "three";
import { describe, expect, it } from "vitest";
import { LIGHTMAP_UV_CHANNEL, applyLightmap, removeLightmap } from "./applyLightmap";

function mesh(
  name: string,
  withUv1: boolean,
  material: Material | Material[] = new MeshStandardMaterial(),
) {
  const geometry = new BoxGeometry();
  if (withUv1) geometry.setAttribute("uv1", new BufferAttribute(new Float32Array(48), 2));
  const m = new Mesh(geometry, material);
  m.name = name;
  m.receiveShadow = true;
  return m;
}

describe("applyLightmap", () => {
  it("sets the lightmap, its UV channel and its intensity on the material", () => {
    const root = new Object3D();
    const floor = mesh("floor", true);
    root.add(floor);
    const texture = new Texture();
    const result = applyLightmap(root, texture, 1.4);
    const material = floor.material as MeshStandardMaterial;
    expect(material.lightMap).toBe(texture);
    expect(material.lightMapIntensity).toBe(1.4);
    expect(texture.channel).toBe(LIGHTMAP_UV_CHANNEL);
    expect(texture.channel).toBe(1);
    expect(result).toEqual({ applied: 1, skipped: [] });
  });

  it("does not clone the texture", () => {
    const root = new Object3D();
    root.add(mesh("a", true), mesh("b", true));
    const texture = new Texture();
    applyLightmap(root, texture, 1);
    const materials = root.children.map((c) => (c as Mesh).material as MeshStandardMaterial);
    expect(materials.every((m) => m.lightMap === texture)).toBe(true);
  });

  it("skips a mesh without uv1 and names it", () => {
    const root = new Object3D();
    const lit = mesh("lit", true);
    const bare = mesh("bare", false);
    root.add(lit, bare);
    const result = applyLightmap(root, new Texture(), 1);
    expect(result).toEqual({ applied: 1, skipped: ["bare"] });
    expect((bare.material as MeshStandardMaterial).lightMap).toBeNull();
    expect(bare.receiveShadow).toBe(true);
  });

  it("stops a lit mesh from receiving the sun's shadow (no double shadow)", () => {
    const root = new Object3D();
    const lit = mesh("lit", true);
    root.add(lit);
    applyLightmap(root, new Texture(), 1);
    expect(lit.receiveShadow).toBe(false);
  });

  it("handles meshes with several materials and ones without lightMap support", () => {
    const root = new Object3D();
    const a = new MeshStandardMaterial();
    const b = new MeshStandardMaterial();
    const multi = mesh("multi", true, [a, b]);
    root.add(multi);
    const texture = new Texture();
    applyLightmap(root, texture, 2);
    expect(a.lightMap).toBe(texture);
    expect(b.lightMapIntensity).toBe(2);
    // A material type that has `lightMap` still works; one without it is left alone.
    const basic = mesh("basic", true, new MeshBasicMaterial());
    const other = mesh("other", true, { type: "Custom", needsUpdate: false } as never);
    root.add(basic, other);
    expect(() => applyLightmap(root, texture, 1)).not.toThrow();
  });

  it("applies nothing to an empty scene", () => {
    expect(applyLightmap(new Object3D(), new Texture(), 1)).toEqual({ applied: 0, skipped: [] });
  });

  it("removeLightmap puts the materials back without disposing the texture", () => {
    const root = new Object3D();
    const floor = mesh("floor", true);
    root.add(floor);
    const texture = new Texture();
    let disposed = false;
    texture.addEventListener("dispose", () => (disposed = true));
    applyLightmap(root, texture, 1);
    removeLightmap(root, texture);
    expect((floor.material as MeshStandardMaterial).lightMap).toBeNull();
    expect(disposed).toBe(false);
  });
});
