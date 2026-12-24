import { existsSync } from "node:fs";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { assetManifestSchema, type AssetEntry } from "@church/shared";
import { checkAssetFit } from "../../apps/client/src/game/assets/fitCheck";
import { AVATAR_LIMITS } from "../../apps/client/src/game/avatar/avatarContract";
import {
  BASIS_TRANSCODER_FILES,
  CLASS_LIMITS,
  DRACO_DECODER_FILES,
  INITIAL_DOWNLOAD_LIMIT_BYTES,
  LIGHTMAP_MAX_SIZE,
  type ClassLimits,
} from "./classes";
import { reportGlb, imageSize, type GlbReport } from "./report";

// `npm run assets:check`: the budget (plan section 6, invariant 8) as a command. Reads the manifest
// and the shipped files, prints one line per violation with the file name, exits 1 on any.

export interface Violation {
  file: string;
  message: string;
}

const DRACO_EXTENSION = "KHR_draco_mesh_compression";
const BASIS_EXTENSION = "KHR_texture_basisu";
const KTX2_MIME = "image/ktx2";

const kb = (bytes: number) => `${(bytes / 1000).toFixed(1)} KB`;

/**
 * The rules that need only one file's report and its class. A rigged avatar's triangles, material
 * count and clips are judged by its contract (`checkAssetFit`), so they are not repeated here.
 */
export function checkReport(
  file: string,
  entry: AssetEntry,
  report: GlbReport,
  limits: ClassLimits = CLASS_LIMITS[entry.class],
): Violation[] {
  const found: Violation[] = [];
  const add = (message: string) => found.push({ file, message });
  const name = `class "${entry.class}"`;
  if (report.bytes > limits.maxBytes) {
    add(`${kb(report.bytes)} is over the ${name} limit of ${kb(limits.maxBytes)}`);
  }
  if (entry.class !== "avatar") {
    if (report.triangles > limits.maxTriangles) {
      add(`${report.triangles} triangles is over the ${name} limit of ${limits.maxTriangles}`);
    }
    if (report.materials > limits.maxMaterials) {
      add(`${report.materials} materials is over the ${name} limit of ${limits.maxMaterials}`);
    }
  }
  // The avatar atlas has one exact size (Spec 31); every other class has only an upper limit.
  const atlas = entry.class === "avatar" ? AVATAR_LIMITS.atlasSize : null;
  if (atlas !== null && report.textures.length === 0) {
    add(`has no texture, the avatar atlas must be ${atlas}x${atlas}`);
  }
  for (const texture of report.textures) {
    const side = Math.max(texture.width ?? 0, texture.height ?? 0);
    if (atlas !== null) {
      if (texture.width !== atlas || texture.height !== atlas) {
        const size =
          texture.width === null || texture.height === null
            ? "unknown size"
            : `${texture.width}x${texture.height}`;
        add(`texture "${texture.name}" is ${size}, the avatar atlas must be ${atlas}x${atlas}`);
      }
    } else if (side > limits.maxTextureSize) {
      add(
        `texture "${texture.name}" is ${texture.width}x${texture.height}, the ${name} limit is ${limits.maxTextureSize}x${limits.maxTextureSize}`,
      );
    }
    if (texture.mimeType !== KTX2_MIME) {
      add(`texture "${texture.name}" is ${texture.mimeType || "unknown"}, not KTX2`);
    }
  }
  if (report.meshCount > 0 && !report.extensionsUsed.includes(DRACO_EXTENSION)) {
    add(`the meshes are not Draco-compressed (${DRACO_EXTENSION} is missing)`);
  }
  if (report.textures.length > 0 && !report.extensionsUsed.includes(BASIS_EXTENSION)) {
    add(`the textures are not KTX2 (${BASIS_EXTENSION} is missing)`);
  }
  if (entry.bytes !== report.bytes) {
    add(
      `the manifest says ${entry.bytes} bytes, the file has ${report.bytes} (rebuild the assets)`,
    );
  }
  if (entry.triangles !== report.triangles) {
    add(
      `the manifest says ${entry.triangles} triangles, the file has ${report.triangles} (rebuild the assets)`,
    );
  }
  return found;
}

async function filesIn(dir: string, extension: string): Promise<string[]> {
  if (!existsSync(dir)) return [];
  return (await readdir(dir)).filter((entry) => entry.endsWith(extension)).sort();
}

/** The gzip size of the production build's JS and CSS (not the copies of the public assets). */
async function gzipBytes(distDir: string): Promise<{ js: number; css: number }> {
  const totals = { js: 0, css: 0 };
  const skip = new Set(["decoders", "models", "textures", "audio"]);
  const walk = async (dir: string, relative: string): Promise<void> => {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const rel = relative ? `${relative}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        if (relative === "assets" && skip.has(entry.name)) continue;
        await walk(path.join(dir, entry.name), rel);
      } else if (entry.name.endsWith(".js") || entry.name.endsWith(".css")) {
        const bytes = gzipSync(await readFile(path.join(dir, entry.name)), { level: 9 }).length;
        if (entry.name.endsWith(".js")) totals.js += bytes;
        else totals.css += bytes;
      }
    }
  };
  await walk(distDir, "");
  return totals;
}

export interface InitialDownload {
  models: number;
  decoders: number;
  js: number;
  css: number;
  total: number;
}

export interface CheckOptions {
  /** `apps/client/public`. */
  publicDir: string;
  /** `apps/client/dist`. Missing: the initial-download rule is skipped and a note says so. */
  distDir: string | null;
}

export interface CheckResult {
  violations: Violation[];
  notes: string[];
  assetCount: number;
  initial: InitialDownload | null;
}

export async function checkAssets(options: CheckOptions): Promise<CheckResult> {
  const assetsDir = path.join(options.publicDir, "assets");
  const violations: Violation[] = [];
  const notes: string[] = [];
  const result = (assetCount: number, initial: InitialDownload | null): CheckResult => ({
    violations,
    notes,
    assetCount,
    initial,
  });

  const manifestPath = path.join(assetsDir, "manifest.json");
  if (!existsSync(manifestPath)) {
    violations.push({ file: "manifest.json", message: "is missing (run npm run assets:build)" });
    return result(0, null);
  }
  let parsed;
  try {
    parsed = assetManifestSchema.safeParse(JSON.parse(await readFile(manifestPath, "utf8")));
  } catch {
    violations.push({ file: "manifest.json", message: "is not valid JSON" });
    return result(0, null);
  }
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      violations.push({
        file: "manifest.json",
        message: `${issue.path.join(".") || "(root)"}: ${issue.message}`,
      });
    }
    return result(0, null);
  }
  const manifest = parsed.data;

  const listed = new Set<string>();
  let initialModels = 0;
  for (const name of Object.keys(manifest.assets).sort()) {
    const entry = manifest.assets[name]!;
    const relative = entry.url.replace(/^\/assets\//, "");
    listed.add(relative);
    if (!entry.url.startsWith("/assets/models/")) {
      violations.push({ file: name, message: `url ${entry.url} is not under /assets/models/` });
      continue;
    }
    const filePath = path.join(assetsDir, relative);
    if (!existsSync(filePath)) {
      violations.push({
        file: relative,
        message: `is in the manifest (${name}) but missing on disk`,
      });
      continue;
    }
    const bytes = new Uint8Array(await readFile(filePath));
    let report: GlbReport;
    try {
      report = reportGlb(bytes);
    } catch (error) {
      const detail = error instanceof Error ? error.message : "unreadable";
      violations.push({ file: relative, message: `cannot be read: ${detail}` });
      continue;
    }
    violations.push(...checkReport(relative, entry, report));
    for (const problem of checkAssetFit(name, bytes)) {
      violations.push({ file: relative, message: `${problem.asset}: ${problem.message}` });
    }
    if (entry.group === "initial") initialModels += bytes.length;
    if (entry.lightmap) {
      const lightmapRelative = entry.lightmap.url.replace(/^\/assets\//, "");
      listed.add(lightmapRelative);
      const lightmapPath = path.join(assetsDir, lightmapRelative);
      if (!existsSync(lightmapPath)) {
        violations.push({
          file: lightmapRelative,
          message: `lightmap of ${name} is missing on disk`,
        });
      } else {
        const data = new Uint8Array(await readFile(lightmapPath));
        const size = imageSize(data);
        if (!size) {
          violations.push({ file: lightmapRelative, message: "lightmap is not a KTX2 file" });
        } else if (Math.max(size[0], size[1]) > LIGHTMAP_MAX_SIZE) {
          violations.push({
            file: lightmapRelative,
            message: `lightmap is ${size[0]}x${size[1]}, the limit is ${LIGHTMAP_MAX_SIZE}x${LIGHTMAP_MAX_SIZE}`,
          });
        }
        if (entry.group === "initial") initialModels += data.length;
      }
    }
  }

  for (const [folder, extension] of [
    ["models", ".glb"],
    ["textures", ".ktx2"],
  ] as const) {
    for (const file of await filesIn(path.join(assetsDir, folder), extension)) {
      if (!listed.has(`${folder}/${file}`)) {
        violations.push({
          file: `${folder}/${file}`,
          message: "is not in the manifest (a stale or hand-placed file; run npm run assets:build)",
        });
      }
    }
  }

  let decoderBytes = 0;
  for (const [folder, files] of [
    ["draco", DRACO_DECODER_FILES],
    ["basis", BASIS_TRANSCODER_FILES],
  ] as const) {
    for (const file of files) {
      const relative = `decoders/${folder}/${file}`;
      const filePath = path.join(assetsDir, relative);
      const size = existsSync(filePath) ? (await stat(filePath)).size : 0;
      if (size === 0) {
        violations.push({ file: relative, message: "decoder file is missing or empty" });
      }
      decoderBytes += size;
    }
  }

  let initial: InitialDownload | null = null;
  if (options.distDir && existsSync(options.distDir)) {
    const { js, css } = await gzipBytes(options.distDir);
    const total = initialModels + decoderBytes + js + css;
    initial = { models: initialModels, decoders: decoderBytes, js, css, total };
    if (total > INITIAL_DOWNLOAD_LIMIT_BYTES) {
      violations.push({
        file: "initial download",
        message: `${kb(total)} (models ${kb(initialModels)}, decoders ${kb(decoderBytes)}, JS gzip ${kb(js)}, CSS gzip ${kb(css)}) is over the limit of ${kb(INITIAL_DOWNLOAD_LIMIT_BYTES)}`,
      });
    }
  } else {
    notes.push(
      "apps/client/dist is missing: the initial download rule was skipped (run npm run build first)",
    );
  }
  return result(Object.keys(manifest.assets).length, initial);
}

async function main(): Promise<number> {
  const args = process.argv.slice(2);
  const flag = (name: string) => {
    const at = args.indexOf(name);
    return at >= 0 ? args[at + 1] : undefined;
  };
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
  const publicDir = flag("--public") ?? path.join(root, "apps/client/public");
  const distDir = flag("--dist") ?? path.join(root, "apps/client/dist");
  const result = await checkAssets({ publicDir, distDir });
  for (const violation of result.violations) {
    console.error(`FAIL ${violation.file}: ${violation.message}`);
  }
  for (const note of result.notes) console.log(`note: ${note}`);
  if (result.initial) {
    const i = result.initial;
    console.log(
      `initial download: ${kb(i.total)} of ${kb(INITIAL_DOWNLOAD_LIMIT_BYTES)} (models ${kb(i.models)}, decoders ${kb(i.decoders)}, JS gzip ${kb(i.js)}, CSS gzip ${kb(i.css)}), margin ${kb(INITIAL_DOWNLOAD_LIMIT_BYTES - i.total)}`,
    );
  }
  console.log(
    `assets:check: ${result.assetCount} asset(s), ${result.violations.length} violation(s)`,
  );
  return result.violations.length === 0 ? 0 : 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then(
    (code) => process.exit(code),
    (error: unknown) => {
      console.error("assets:check failed to run:", error);
      process.exit(1);
    },
  );
}
