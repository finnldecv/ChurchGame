# Feature Spec 33 — Asset Pipeline (Phase 5, part 5 of 9)

| | |
|---|---|
| **Phase** | 5 — Art, polish & mobile (`docs/project-plan.md` §5) |
| **Units** | 5.11 Optimize script (Draco, KTX2, resize), 5.12 Manifest, decoders and budget check |
| **Estimate** | ≈ 2–3 days |
| **Status** | Not started |
| **Depends on** | Spec 28 — Ambient audio & Phase 4 verification (Phase 4 complete). Needs no art. |
| **Blocks** | Specs 30, 31, 32 (nothing can ship without it), Spec 37 |

Phase 5 is split into nine specs:

1. Spec 29 — Art direction and scene palette: units 5.1–5.2
2. Spec 30 — Church and props models: units 5.3–5.5
3. Spec 31 — Rigged chibi avatar and animations: units 5.6–5.8
4. Spec 32 — Outfit system: units 5.9–5.10
5. **Spec 33 — Asset pipeline (gltf-transform)** (this spec): units 5.11–5.12
6. Spec 34 — UI design pass: units 5.13–5.14
7. Spec 35 — Mobile controls and responsive UI: units 5.15–5.17
8. Spec 36 — Day/evening lighting and particles: units 5.18–5.19
9. Spec 37 — Performance pass and Phase 5 verification: units 5.20–5.22 (phase "done when")

This spec is numbered fifth because it is the fifth checklist item, but **build it right after
Spec 29** (or first): Specs 30–32 cannot ship a model without it.

## 1. Goal

`code-standards.md` says shipped files are produced only by the asset pipeline script. It does not
exist yet. This spec builds it: a command that takes raw GLB exports from `assets-src/`, applies
Draco, KTX2 and texture resizing with `gltf-transform`, writes the shipped files and a manifest
into `apps/client/public/assets/`, copies the self-hosted decoders, and checks every output
against the performance budget. Run twice on the same input it makes the same output.

**Done when:** `npm run assets:build` turns a fixture GLB into a Draco-compressed, KTX2-textured,
resized file under `public/assets/models/` plus a manifest entry, deterministically.
`npm run assets:check` fails with a readable message for each kind of budget violation and passes
on a good set, including the sum against the 15 MB initial download limit. The decoders are served
from the app's own origin. CI runs the check. No file in `public/assets/**` was ever edited by
hand.

## 2. References

- `context/architecture.md` — Stack (3D assets: Blender → glTF/GLB, Draco + KTX2 via
  gltf-transform), Static assets, Invariants 8 and 9
- `context/code-standards.md` — 3D Assets (source in `assets-src/`, shipped only by the pipeline,
  kebab-case names, avatars ≤ 5k triangles, one material, 512² atlas, `*_collider`), Data and
  Storage (binary assets in `public/assets/`), Testing
- `context/ai-workflow-rules.md` — **Protected: `apps/client/public/assets/**` is generated, so
  regenerate it from `assets-src/`; `assets-src/**` is not edited.** Missing requirements go to the
  tracker.
- `docs/project-plan.md` §3 (gltf-transform), §6 (budget table, initial ≤ 15 MB), §7 (asset
  sources), §9
- Spec 29 (asset classes and limits), Spec 30 (manifest reader, loaders), Spec 31 (avatar contract)

## 3. Scope

### In scope

- A script package that reads `assets-src/export/**/*.glb` and writes `public/assets/`
- Mesh compression (Draco), texture compression (KTX2) and resizing by asset class
- Hashed output names and `manifest.json`
- Copying Draco decoders and the Basis transcoder from the installed `three` into
  `public/assets/decoders/`
- A budget check (`assets:check`) and its CI step
- Documentation of the required local tool (`toktx`) and of how an artist runs the pipeline

### Out of scope

- Authoring or editing models, textures or audio. Audio files go through a later, similar step
  (Spec 28 left `public/assets/audio/` for real files; an `audio` class is an open question)
- The loaders and the manifest reader on the client (Spec 30)
- Blender automation (`.blend` files are not read; the artist exports GLB)
- A CDN, cache headers and deploy (Phase 8). The hashed names make them easy

## 4. Technical decisions

| Decision | Choice | Why |
|---|---|---|
| Location | `tools/asset-pipeline/` (a TypeScript script folder at the repo root, run with `tsx`, added to the root `workspaces` only if it needs its own dependencies). Root scripts: `assets:build`, `assets:check`. | It is build tooling, not app code and not shared runtime code |
| Library | `@gltf-transform/core`, `@gltf-transform/extensions`, `@gltf-transform/functions` (pinned, MIT), `draco3dgltf` for the encoder, `sharp` only if resizing needs it (`textureCompress` can use it). Versions recorded. | Plan §3 names gltf-transform |
| KTX2 tool | `textureCompress` with `toktx` (KTX-Software) on the PATH. If `toktx` is missing, `assets:build` stops with the install instruction. **Unit tests never need it.** | gltf-transform's KTX2 encoder shells out to it |
| Steps | `dedup` → `prune` → `weld` → `resample` (animations) → resize textures by class → `textureCompress` (KTX2, ETC1S for color, UASTC for anything where quality shows, per class) → `draco` (quantization per attribute set). `quantize` is **not** combined with Draco. | The standard chain, one decision per class in config |
| Skinned meshes | Draco on the avatar is attempted first (plan and invariant 8 say Draco). If skin attributes or the custom `_OUTFIT_MASK` do not survive, the fallback is Meshopt for avatars only, recorded in the tracker as a deviation with a proposal for the invariant's wording. | Verify, do not assume |
| Classes | `area`, `prop`, `decor`, `avatar`, `fx`, from the guide (Spec 29). `tools/asset-pipeline/classes.ts` holds each class's limits: max triangles, max materials, max texture size, max file bytes, required extensions. A file's class comes from its folder: `assets-src/export/<class>/<name>.glb`. | One table, shared by build and check |
| Texture sizes | Initial: avatar atlas 512, props atlas 1024, areas 1024 (lightmaps 1024), fx 256. Never upscaled. Non-power-of-two inputs are resized to the nearest lower power of two (KTX2 mip chains). | Plan §6 |
| Output names | `public/assets/models/<name>.<hash8>.glb`, where the hash is of the output bytes. Old hashed files for the same name are removed by the script. | Long cache, no stale files |
| Manifest | `public/assets/manifest.json`: `{ v: 1, assets: { <name>: { url, bytes, triangles, class, group, lightmap? } }, decoders: { draco, basis } }`. `group` is `initial` or `stream`. Its zod schema lives in `tools/asset-pipeline/manifestSchema.ts` and is **duplicated nowhere**: the client reader (Spec 30) imports it from `@church/shared` (move the schema to `shared/src/assetManifest.ts`). | Invariant 4 |
| Determinism | Entries sorted, no timestamps, the hash of the content. A test runs `build` twice on the fixture and compares bytes (the KTX2 step is stubbed in tests). | Reviewable diffs |
| Decoders | The script copies `draco_decoder.js`, `draco_decoder.wasm`, `draco_wasm_wrapper.js` and the Basis transcoder (`basis_transcoder.js`, `.wasm`) from `node_modules/three/examples/jsm/libs/` into `public/assets/decoders/{draco,basis}/`. Licences (Apache 2.0) are noted in the tracker. | Self-hosted (Spec 30). No third-party request at load. |
| Committed or built | The shipped files are **committed**, so CI, deploy and developers without Blender or `toktx` work. A binary diff in git is accepted. Git LFS is an open question. | Simple. Reversible. |
| Budget check | `assets:check` reads the manifest and the files and fails on: triangles, materials, texture sizes or file bytes above the class limit; a missing Draco or KTX2 extension; a file in `public/assets/models/` that is not in the manifest (and the reverse); a missing decoder; an avatar without the eight clips or the mask attribute; the **initial group total plus the built JS and CSS (gzip)** above 15 MB. It prints each violation with the file name. | Plan §6, invariant 8 |
| Layout fit | The check also runs the Spec 30 fit test (bounding boxes against `shared` layout). | One command |
| CI | A step `npm run assets:check` in `.github/workflows/ci.yml` after `build`. | Same order rule as before |
| Safety | The script reads only `assets-src/export/` and writes only inside `public/assets/`. A path outside is refused. `assets-src/**` is never written. | Protected folders |
| Large input | A source file over 64 MB is refused with a message. | Sanity |

## 5. Files created or changed by this spec

```
tools/asset-pipeline/
├─ classes.ts                     # per-class limits (+ tests)
├─ plan.ts                        # which steps for which file (pure, + tests)
├─ optimize.ts                    # the gltf-transform chain
├─ build.ts                       # CLI: read, optimize, hash, write, decoders, manifest
├─ check.ts                       # CLI: budget and consistency check
├─ report.ts                      # triangle, material, texture counts (+ tests)
├─ fixtures.ts                    # makes small GLBs in memory for tests
├─ README.md                      # how an artist runs it, toktx install
packages/shared/src/
├─ assetManifest.ts               # manifest zod schema (+ tests)
package.json                      # scripts: assets:build, assets:check
.github/workflows/ci.yml          # + assets:check step
context/architecture.md, code-standards.md   # pipeline section
```

## 6. Implementation units

---

### Unit 5.11 — Optimize script (Draco, KTX2, resize)

**Boundary:** `tools/asset-pipeline/`

**Tasks**

1. Install and pin the libraries. Record versions and the licence of each.
2. `classes.ts` and `plan.ts` (+ tests: each class gets the right steps and sizes, an unknown
   class folder is an error, a texture is never upscaled).
3. `report.ts` (+ tests on fixtures: triangle count, material count, texture dimensions).
4. `optimize.ts` and `build.ts`: write only under `public/assets/`, hash names, delete stale
   hashes, copy the decoders, write the manifest.
5. `fixtures.ts`: a prop, an area with a second UV set and a skinned two-bone avatar with eight
   clips, made in memory. **No test fixture is stored under `public/assets/` or `assets-src/`.**
6. Document in `README.md` how to install `toktx` and run the commands on Windows, macOS and Linux.

**Verify**

- `assets:build` on a fixture set (written to a temp folder by a dev-only flag) produces files
  with `KHR_draco_mesh_compression` and `KHR_texture_basisu`, smaller than the input, and the
  decoders.
- Run twice: identical bytes and manifest.
- Without `toktx`: a clear stop, nothing half written.
- The avatar fixture keeps its joints, weights, clips and a custom attribute after Draco (or the
  fallback decision is recorded).
- `npm test`, `npm run typecheck` and `npm run lint` pass.

---

### Unit 5.12 — Manifest, decoders and budget check

**Boundary:** `tools/asset-pipeline/`, `packages/shared/src/`, `.github/workflows/ci.yml`

**Tasks**

1. Move the manifest schema to `shared/src/assetManifest.ts` (+ tests) and use it in both the
   script and (Spec 30) the client.
2. `check.ts` with the rules of §4 (+ tests: each rule fails on a deliberately bad fixture with a
   message that names the file and the limit; a good set passes; the initial group sum).
3. The 15 MB sum uses the production build's JS and CSS gzip sizes from `apps/client/dist`. If
   `dist` is missing, the check says so and skips only that rule (the CI order has `build` first).
4. Add the CI step. Add `README` notes for artists: where to put exports, which folder is which
   class, what the check prints.
5. Update `architecture.md` (Stack row, Static assets) and `code-standards.md` (3D Assets).

**Verify**

- A fixture with 6k avatar triangles, a 2048² atlas, a missing clip, an extra material, a missing
  decoder, an unlisted file: each one is reported by name.
- Initial total at the moment (no models yet): the JS and CSS only, recorded, with the margin
  under 15 MB.
- `npm test`, `npm run typecheck`, `npm run lint`, `npm run format:check` and `npm run build`
  pass; CI file is valid (lint the YAML by running the steps locally).

## 7. Invariants that apply

- **#4 Shared definitions:** the manifest schema lives in `shared`.
- **#8 Budget:** this spec is the enforcement of it (compression, sizes, sums).
- **#9 Secrets:** nothing in assets or the manifest.

Code standards to watch: shipped files only from the pipeline, kebab-case names, binary assets
under `public/assets/`, tests next to the code, named exports.

## 8. Definition of done

- [ ] Units 5.11 and 5.12 complete, each verified as described
- [ ] `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test` and `npm run build`
      pass, and `npm run assets:check` passes on the committed set
- [ ] No architecture invariant violated (§7)
- [ ] No visible frame-rate drop on the *Super light* preset (no runtime change here)
- [ ] `context/architecture.md` and `context/code-standards.md` updated
- [ ] `context/progress-tracker.md` updated (versions, licences, the skinned-mesh decision, the
      measured initial total)
- [ ] No file in `public/assets/**` or `assets-src/**` edited by hand

## 9. Open questions (defaults used)

- Commit the shipped files or build them in CI? Default: commit. Git LFS if the repository grows
  too much.
- An `audio` asset class (OGG/MP3 transcoding, loudness) for the real music and effects of
  Spec 28? Default: not in this spec. The source and licence of the audio is still open.
- Meshopt for the avatar if Draco breaks skinning or the mask? Default: only on failure, with a
  proposal to the plan's invariant text.
