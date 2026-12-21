import { describe, expect, it } from "vitest";
import { makeAvatarGlb, makeModelGlb, fakeKtx2 } from "./fixtures";
import { imageSize, readGlbChunks, reportGlb } from "./report";

describe("reportGlb", () => {
  it("counts triangles and materials", async () => {
    const report = reportGlb(await makeModelGlb("prop-box", { triangles: 120 }));
    expect(report.triangles).toBe(120);
    expect(report.materials).toBe(1);
    expect(report.textures).toEqual([]);
    expect(report.meshCount).toBe(1);
  });

  it("leaves *_collider meshes out of the triangle count", async () => {
    const report = reportGlb(await makeModelGlb("prop-box", { triangles: 50, collider: true }));
    expect(report.triangles).toBe(50);
    expect(report.meshCount).toBe(1);
  });

  it("reads texture dimensions", async () => {
    const report = reportGlb(await makeModelGlb("prop-box", { textureSize: 128 }));
    expect(report.textures).toHaveLength(1);
    expect(report.textures[0]).toMatchObject({ mimeType: "image/png", width: 128, height: 128 });
  });

  it("lists the animation clips of an avatar", async () => {
    const report = reportGlb(await makeAvatarGlb());
    expect(report.clips).toHaveLength(8);
    expect(report.materials).toBe(1);
  });

  it("throws on bytes that are not a GLB", () => {
    expect(() => reportGlb(new Uint8Array(40))).toThrow(/not a GLB/);
    expect(() => readGlbChunks(new Uint8Array(4))).toThrow(/too short/);
  });
});

describe("imageSize", () => {
  it("reads a KTX2 header", () => {
    expect(imageSize(fakeKtx2(256, 128))).toEqual([256, 128]);
  });

  it("returns null for a format it does not read", () => {
    expect(imageSize(new Uint8Array(64))).toBeNull();
  });
});
