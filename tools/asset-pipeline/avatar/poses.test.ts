import path from "node:path";
import { fileURLToPath } from "node:url";
import type { Document, Node } from "@gltf-transform/core";
import { beforeAll, describe, expect, it } from "vitest";
import { createKitIo } from "../kits/convert";
import { buildAvatar } from "./build";

const kits = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../assets-src/kits/characters",
);
/** Lengths below are in the mannequin's own units, as in `poses.ts`. */
const SCALE = 1.4 / 2.2;

let bytes: Uint8Array;
beforeAll(async () => {
  bytes = await buildAvatar(kits);
});

/** The document with its bones posed as in one keyframe of a clip. */
async function posed(clip: string, frame: number): Promise<Document> {
  const doc = await createKitIo().readBinary(bytes);
  const animation = doc
    .getRoot()
    .listAnimations()
    .find((a) => a.getName() === clip)!;
  for (const channel of animation.listChannels()) {
    const value: number[] = channel
      .getSampler()!
      .getOutput()!
      .getElement(frame, [] as number[]);
    const node = channel.getTargetNode()!;
    if (channel.getTargetPath() === "rotation") {
      node.setRotation(value as [number, number, number, number]);
    } else {
      node.setTranslation(value as [number, number, number]);
    }
  }
  return doc;
}

function at(doc: Document, bone: string): [number, number, number] {
  const node: Node = doc
    .getRoot()
    .listNodes()
    .find((n) => n.getName() === bone)!;
  const [x, y, z] = node.getWorldTranslation();
  return [x / SCALE, y / SCALE, z / SCALE];
}

describe.each(["pray", "kneel"])("the %s pose", (clip) => {
  it("brings the hands together in front of the chest", async () => {
    const doc = await posed(clip, 0);
    for (const [side, sign] of [
      ["l", 1],
      ["r", -1],
    ] as const) {
      const [x, y, z] = at(doc, `hand.${side}`);
      expect(x * sign).toBeGreaterThan(0);
      expect(x * sign).toBeLessThan(0.13);
      // Beyond the front of the gown (0.19), between the hips and the chin.
      expect(z).toBeGreaterThan(0.25);
      expect(y).toBeGreaterThan(at(doc, "hips")[1] + 0.25);
      expect(y).toBeLessThan(at(doc, "head")[1]);
    }
  });

  it("loops without a jump and moves every bone, so no other clip shows through", async () => {
    const doc = await createKitIo().readBinary(bytes);
    const animation = doc
      .getRoot()
      .listAnimations()
      .find((a) => a.getName() === clip)!;
    const bones = doc.getRoot().listSkins()[0]!.listJoints();
    const rotated = animation.listChannels().filter((c) => c.getTargetPath() === "rotation");
    expect(rotated).toHaveLength(bones.length);
    for (const channel of animation.listChannels()) {
      const output = channel.getSampler()!.getOutput()!;
      expect(output.getElement(output.getCount() - 1, [])).toEqual(output.getElement(0, []));
    }
  });
});

describe("standing and kneeling", () => {
  it("pray stands: the hips stay at their rest height", async () => {
    expect(at(await posed("pray", 0), "hips")[1]).toBeCloseTo(0.406, 2);
  });

  it("kneel puts both knees on the floor, the feet behind them", async () => {
    const doc = await posed("kneel", 0);
    expect(at(doc, "hips")[1]).toBeLessThan(0.25);
    for (const side of ["l", "r"]) {
      const knee = at(doc, `lowerleg.${side}`);
      const foot = at(doc, `foot.${side}`);
      expect(knee[1]).toBeGreaterThan(0);
      expect(knee[1]).toBeLessThan(0.13);
      expect(foot[1]).toBeGreaterThan(0);
      expect(foot[2]).toBeLessThan(knee[2] - 0.1);
    }
  });
});
