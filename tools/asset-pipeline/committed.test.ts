import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { assetManifestSchema, parseAssetManifest } from "@church/shared";
import { describe, expect, it } from "vitest";

// The committed manifest is what the game reads today: it must be valid for the strict writer
// schema and for the client's lenient reader.
const manifestPath = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../apps/client/public/assets/manifest.json",
);

describe("the committed manifest", () => {
  it("is valid for the writer schema and the client reader", () => {
    const json: unknown = JSON.parse(readFileSync(manifestPath, "utf8"));
    expect(assetManifestSchema.safeParse(json).success).toBe(true);
    const read = parseAssetManifest(json);
    expect(read.decoders.draco).toBe("/assets/decoders/draco/");
    expect(Object.keys(read.assets)).toEqual(
      Object.keys((json as { assets: object }).assets).sort(),
    );
  });
});
