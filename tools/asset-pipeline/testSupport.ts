import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { buildAssets, type BuildResult } from "./build";
import { stubKtx2Encoder } from "./fixtures";

// Helpers for the tests that run the build on fixtures in a temp folder.

const folders: string[] = [];

export async function tempDir(): Promise<string> {
  const dir = await mkdtemp(path.join(os.tmpdir(), "church-assets-test-"));
  folders.push(dir);
  return dir;
}

export async function cleanTempDirs(): Promise<void> {
  await Promise.all(folders.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
}

export interface BuiltSet {
  root: string;
  /** `<root>/out`, what `apps/client/public` is in the real repo. */
  publicDir: string;
  assetsDir: string;
  result: BuildResult;
}

/** `sources` maps `<class>/<name>.glb` to bytes. Builds with the stub KTX2 encoder. */
export async function buildFixtureSet(
  sources: Record<string, Uint8Array>,
  into?: string,
): Promise<BuiltSet> {
  const root = into ?? (await tempDir());
  const sourceDir = path.join(root, "src");
  const publicDir = path.join(root, "out");
  const assetsDir = path.join(publicDir, "assets");
  await mkdir(sourceDir, { recursive: true });
  for (const [relative, bytes] of Object.entries(sources)) {
    const file = path.join(sourceDir, relative);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, bytes);
  }
  const result = await buildAssets({
    sourceDir,
    outputDir: assetsDir,
    ktx2: stubKtx2Encoder,
  });
  return { root, publicDir, assetsDir, result };
}
