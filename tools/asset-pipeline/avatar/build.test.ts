import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  AVATAR_HEIGHT,
  checkAvatarJson,
  type AvatarGltfJson,
} from "../../../apps/client/src/game/avatar/avatarContract";
import { buildAvatar } from "./build";

const kits = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../assets-src/kits/characters",
);

function jsonOf(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset);
  const length = view.getUint32(12, true);
  return JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + length))) as AvatarGltfJson & {
    accessors: { count: number; min?: number[]; max?: number[] }[];
  };
}

describe("buildAvatar", () => {
  it("follows the avatar contract", async () => {
    const json = jsonOf(await buildAvatar(kits));
    expect(checkAvatarJson(json)).toEqual([]);
  });

  it("stands on the floor at the player height", async () => {
    const json = jsonOf(await buildAvatar(kits));
    const boxes = json.meshes!.map((mesh) => {
      const accessor = json.accessors[mesh.primitives![0]!.attributes!.POSITION!]!;
      return [accessor.min![1]!, accessor.max![1]!] as const;
    });
    expect(Math.min(...boxes.map((b) => b[0]))).toBeCloseTo(0, 2);
    expect(Math.max(...boxes.map((b) => b[1]))).toBeCloseTo(AVATAR_HEIGHT, 1);
  });

  it("makes the same bytes from the same inputs", async () => {
    const [a, b] = await Promise.all([buildAvatar(kits), buildAvatar(kits)]);
    expect(Buffer.from(a).equals(Buffer.from(b))).toBe(true);
  });
});
