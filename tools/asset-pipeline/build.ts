import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { copyFile, mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  assetManifestSchema,
  ASSET_MANIFEST_VERSION,
  DEFAULT_BASIS_TRANSCODER_PATH,
  DEFAULT_DRACO_DECODER_PATH,
  type AssetEntry,
} from "@church/shared";
import {
  BASIS_TRANSCODER_FILES,
  DRACO_DECODER_FILES,
  LIGHTMAP_INTENSITY,
  LIGHTMAP_MAX_SIZE,
  MAX_SOURCE_BYTES,
} from "./classes";
import { createToktxEncoder, ToktxMissingError, type Ktx2Encoder } from "./ktx2";
import { optimizeGlb, prepareLightmap } from "./optimize";
import { planAsset, PlanError, type AssetPlan } from "./plan";
import { reportGlb } from "./report";

// `npm run assets:build`: reads `assets-src/export/<class>/<name>.glb`, optimizes each file, and
// writes `public/assets/` (models, lightmap textures, decoders, manifest). It reads only the
// source folder and writes only inside the output folder. Everything is made in memory first, so
// a failure leaves the output folder as it was.

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const DEFAULT_SOURCE_DIR = path.join(repoRoot, "assets-src/export");
export const DEFAULT_OUTPUT_DIR = path.join(repoRoot, "apps/client/public/assets");

export class BuildError extends Error {}

export interface BuildOptions {
  sourceDir: string;
  outputDir: string;
  /** Where the Draco and Basis decoder files are copied from (three's examples). */
  decoderSourceDir?: string;
  /** A stub in tests. Omitted: `toktx`, looked up only if a file needs it. */
  ktx2?: Ktx2Encoder;
}

export interface BuildResult {
  manifest: ReturnType<typeof assetManifestSchema.parse>;
  /** Paths relative to the output folder. */
  written: string[];
  removed: string[];
}

interface SourceFile {
  plan: AssetPlan;
  file: string;
  lightmapFile: string | null;
}

export function isInside(parent: string, child: string): boolean {
  const relative = path.relative(path.resolve(parent), path.resolve(child));
  return relative !== "" && !relative.startsWith("..") && !path.isAbsolute(relative);
}

function hash8(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex").slice(0, 8);
}

function defaultDecoderDir(): string {
  const candidates = [
    path.join(repoRoot, "node_modules/three/examples/jsm/libs"),
    path.join(repoRoot, "apps/client/node_modules/three/examples/jsm/libs"),
  ];
  const found = candidates.find((candidate) => existsSync(path.join(candidate, "draco")));
  if (!found) throw new BuildError("three's decoder files were not found (run npm install)");
  return found;
}

async function listSources(sourceDir: string): Promise<SourceFile[]> {
  if (!existsSync(sourceDir)) return [];
  const sources: SourceFile[] = [];
  for (const folder of (await readdir(sourceDir, { withFileTypes: true })).sort((a, b) =>
    a.name.localeCompare(b.name),
  )) {
    if (!folder.isDirectory()) continue;
    const entries = (await readdir(path.join(sourceDir, folder.name))).sort();
    for (const entry of entries) {
      if (!entry.endsWith(".glb")) continue;
      const plan = planAsset(`${folder.name}/${entry}`);
      const lightmap = entries.find((e) => e === `${plan.name}.lightmap.png`) ?? null;
      sources.push({
        plan,
        file: path.join(sourceDir, folder.name, entry),
        lightmapFile: lightmap ? path.join(sourceDir, folder.name, lightmap) : null,
      });
    }
  }
  return sources;
}

async function needsKtx2(source: SourceFile, bytes: Uint8Array): Promise<boolean> {
  if (source.lightmapFile) return true;
  return reportGlb(bytes).textures.length > 0;
}

export async function buildAssets(options: BuildOptions): Promise<BuildResult> {
  const { sourceDir, outputDir } = options;
  const sources = await listSources(sourceDir);
  const seen = new Set<string>();
  for (const source of sources) {
    if (seen.has(source.plan.name)) throw new BuildError(`two sources named ${source.plan.name}`);
    seen.add(source.plan.name);
  }

  const inputs = new Map<string, Uint8Array>();
  for (const source of sources) {
    const size = (await stat(source.file)).size;
    if (size > MAX_SOURCE_BYTES) {
      throw new BuildError(
        `${source.file} is ${(size / 1048576).toFixed(0)} MB, the limit is ${MAX_SOURCE_BYTES / 1048576} MB`,
      );
    }
    inputs.set(source.plan.name, new Uint8Array(await readFile(source.file)));
  }

  // Stop before anything is written if the tool is missing and a file needs it.
  let ktx2 = options.ktx2 ?? null;
  if (!ktx2) {
    let needed = false;
    for (const source of sources) {
      if (await needsKtx2(source, inputs.get(source.plan.name)!)) needed = true;
    }
    if (needed) {
      ktx2 = await createToktxEncoder();
    }
  }

  const models = new Map<string, { file: string; bytes: Uint8Array; entry: AssetEntry }>();
  const textures = new Map<string, Uint8Array>();
  for (const source of sources) {
    const { plan } = source;
    const optimized = await optimizeGlb(inputs.get(plan.name)!, plan, { ktx2 });
    const file = `models/${plan.name}.${hash8(optimized)}.glb`;
    const report = reportGlb(optimized);
    const entry: AssetEntry = {
      url: `/assets/${file}`,
      bytes: optimized.length,
      triangles: report.triangles,
      class: plan.assetClass,
      group: plan.group,
    };
    if (source.lightmapFile) {
      if (!ktx2) throw new BuildError("no KTX2 encoder for the lightmap");
      const png = await prepareLightmap(
        new Uint8Array(await readFile(source.lightmapFile)),
        LIGHTMAP_MAX_SIZE,
      );
      const ktx = await ktx2({ image: png, mode: "etc1s", srgb: true });
      const textureFile = `textures/${plan.name}-lightmap.${hash8(ktx)}.ktx2`;
      textures.set(textureFile, ktx);
      entry.lightmap = { url: `/assets/${textureFile}`, intensity: LIGHTMAP_INTENSITY };
    }
    models.set(plan.name, { file, bytes: optimized, entry });
  }

  const sortedNames = [...models.keys()].sort();
  const assets: Record<string, AssetEntry> = {};
  for (const name of sortedNames) assets[name] = models.get(name)!.entry;
  const manifest = assetManifestSchema.parse({
    v: ASSET_MANIFEST_VERSION,
    assets,
    decoders: { draco: DEFAULT_DRACO_DECODER_PATH, basis: DEFAULT_BASIS_TRANSCODER_PATH },
  });

  // Everything is ready. Write.
  const decoderSource = options.decoderSourceDir ?? defaultDecoderDir();
  const written: string[] = [];
  const removed: string[] = [];
  const out = (relative: string) => {
    const target = path.join(outputDir, relative);
    if (!isInside(outputDir, target)) throw new BuildError(`refusing to write outside: ${target}`);
    return target;
  };

  await mkdir(out("models"), { recursive: true });
  await mkdir(out("textures"), { recursive: true });
  const keep = new Set<string>();
  for (const name of sortedNames) {
    const model = models.get(name)!;
    await writeFile(out(model.file), model.bytes);
    keep.add(model.file);
    written.push(model.file);
  }
  for (const [file, bytes] of [...textures].sort(([a], [b]) => a.localeCompare(b))) {
    await writeFile(out(file), bytes);
    keep.add(file);
    written.push(file);
  }
  for (const folder of ["models", "textures"]) {
    for (const entry of await readdir(out(folder))) {
      const relative = `${folder}/${entry}`;
      if ((entry.endsWith(".glb") || entry.endsWith(".ktx2")) && !keep.has(relative)) {
        await rm(out(relative));
        removed.push(relative);
      }
    }
  }
  for (const [folder, files] of [
    ["draco", DRACO_DECODER_FILES],
    ["basis", BASIS_TRANSCODER_FILES],
  ] as const) {
    await mkdir(out(`decoders/${folder}`), { recursive: true });
    for (const file of files) {
      await copyFile(path.join(decoderSource, folder, file), out(`decoders/${folder}/${file}`));
      written.push(`decoders/${folder}/${file}`);
    }
  }
  await writeFile(out("manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  written.push("manifest.json");
  return { manifest, written, removed };
}

/** The dev-only flags may point at the OS temp folder; the default is the real folders. */
function checkFlagPath(flag: string, value: string, defaultDir: string): string {
  const resolved = path.resolve(value);
  if (resolved === path.resolve(defaultDir)) return resolved;
  if (isInside(os.tmpdir(), resolved)) return resolved;
  throw new BuildError(`${flag} must be inside ${os.tmpdir()} (a dev-only flag), got ${resolved}`);
}

async function main(): Promise<number> {
  const args = process.argv.slice(2);
  const flag = (name: string) => {
    const at = args.indexOf(name);
    return at >= 0 ? args[at + 1] : undefined;
  };
  const sourceDir = checkFlagPath("--src", flag("--src") ?? DEFAULT_SOURCE_DIR, DEFAULT_SOURCE_DIR);
  const outputDir = checkFlagPath("--out", flag("--out") ?? DEFAULT_OUTPUT_DIR, DEFAULT_OUTPUT_DIR);
  const result = await buildAssets({ sourceDir, outputDir });
  const count = Object.keys(result.manifest.assets).length;
  console.log(`assets:build: ${count} model(s), ${result.written.length} file(s) written`);
  for (const name of Object.keys(result.manifest.assets)) {
    const entry = result.manifest.assets[name]!;
    console.log(
      `  ${name}  ${entry.class}/${entry.group}  ${entry.bytes} bytes  ${entry.triangles} triangles`,
    );
  }
  for (const file of result.removed) console.log(`  removed stale ${file}`);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then(
    (code) => process.exit(code),
    (error: unknown) => {
      if (
        error instanceof ToktxMissingError ||
        error instanceof PlanError ||
        error instanceof BuildError
      ) {
        console.error(`assets:build stopped: ${error.message}`);
      } else {
        console.error("assets:build failed:", error);
      }
      process.exit(1);
    },
  );
}
