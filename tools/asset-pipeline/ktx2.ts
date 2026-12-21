import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

// The KTX2 step shells out to `toktx` (KTX-Software). Everything the build needs from it is one
// function, so tests pass a stub and never need the tool.

const run = promisify(execFile);

export interface Ktx2Request {
  /** A PNG. */
  image: Uint8Array;
  mode: "etc1s" | "uastc";
  /** Color textures are sRGB, data textures (lightmap masks, normals) are linear. */
  srgb: boolean;
}
export type Ktx2Encoder = (request: Ktx2Request) => Promise<Uint8Array>;

export class ToktxMissingError extends Error {
  constructor() {
    super(
      [
        "toktx (KTX-Software) was not found on the PATH. It compresses textures to KTX2.",
        "Install it from https://github.com/KhronosGroup/KTX-Software/releases and open a new terminal:",
        "  Windows: run the KTX-Software installer (it adds toktx to the PATH)",
        "  macOS:   run the .pkg installer, or `brew install ktx`",
        "  Linux:   install the .deb or .rpm from the release page",
        "See tools/asset-pipeline/README.md. Nothing was written.",
      ].join("\n"),
    );
  }
}

export function toktxArguments(
  request: Pick<Ktx2Request, "mode" | "srgb">,
  input: string,
  output: string,
): string[] {
  const encode =
    request.mode === "uastc"
      ? ["--encode", "uastc", "--uastc_quality", "2", "--zcmp", "18"]
      : ["--encode", "etc1s", "--qlevel", "160", "--clevel", "2"];
  return [
    "--t2",
    "--genmipmap",
    ...encode,
    // One thread keeps the output the same from run to run.
    "--threads",
    "1",
    "--assign_oetf",
    request.srgb ? "srgb" : "linear",
    "--assign_primaries",
    "bt709",
    output,
    input,
  ];
}

/** Resolves when `toktx` runs, throws `ToktxMissingError` when it is not installed. */
export async function ensureToktx(): Promise<void> {
  try {
    await run("toktx", ["--version"]);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") throw new ToktxMissingError();
    // Some versions exit non-zero for --version. It ran, so it exists.
  }
}

export async function createToktxEncoder(): Promise<Ktx2Encoder> {
  await ensureToktx();
  return async (request) => {
    const dir = await mkdtemp(path.join(os.tmpdir(), "church-toktx-"));
    try {
      const input = path.join(dir, "in.png");
      const output = path.join(dir, "out.ktx2");
      await writeFile(input, request.image);
      await run("toktx", toktxArguments(request, input, output));
      return new Uint8Array(await readFile(output));
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      throw new Error(`toktx failed: ${detail}`, { cause: error });
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  };
}
