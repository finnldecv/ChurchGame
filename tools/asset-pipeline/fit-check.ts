import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseAssetManifest } from "@church/shared";
import { checkAssetFit } from "../../apps/client/src/game/assets/fitCheck";

// Fit check (Spec 30): reads the shipped manifest and compares each model with the shared layout
// (areas within 5 cm, props within 10 cm, the seat height of pews and benches). Spec 33's
// `assets:check` calls the same function. Run: `npm run assets:fit`. Exit code 1 on any problem.

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const publicDir = path.join(root, "apps/client/public");

async function main(): Promise<number> {
  let raw: string;
  try {
    raw = await readFile(path.join(publicDir, "assets/manifest.json"), "utf8");
  } catch {
    console.log(
      "fit check: no assets/manifest.json, nothing to check (the grey-box church is in use)",
    );
    return 0;
  }
  const manifest = parseAssetManifest(JSON.parse(raw));
  const names = Object.keys(manifest.assets).sort();
  let problems = 0;
  for (const name of names) {
    const entry = manifest.assets[name]!;
    let bytes: Uint8Array;
    try {
      bytes = await readFile(path.join(publicDir, entry.url));
    } catch {
      console.error(`FAIL ${name}: file ${entry.url} is missing`);
      problems++;
      continue;
    }
    const found = checkAssetFit(name, bytes);
    for (const problem of found) console.error(`FAIL ${problem.asset}: ${problem.message}`);
    problems += found.length;
  }
  console.log(`fit check: ${names.length} asset(s), ${problems} problem(s)`);
  return problems === 0 ? 0 : 1;
}

main().then(
  (code) => process.exit(code),
  (error: unknown) => {
    console.error("fit check failed to run:", error);
    process.exit(1);
  },
);
