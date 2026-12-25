# Asset pipeline (Spec 33)

Turns raw GLB exports into the files the game ships. **Nobody edits `apps/client/public/assets/**`
by hand and nobody edits `assets-src/**` by hand** (only `assets:kits` and `assets:avatar` write `export/`): change the source, run the build.

## Where things go

```
assets-src/export/<class>/<name>.glb      the artist's export (input)
apps/client/public/assets/                the shipped result (output, committed)
├─ models/<name>.<hash8>.glb              Draco + KTX2, resized
├─ textures/<name>-lightmap.<hash8>.ktx2  optional lightmap of an area
├─ decoders/draco/, decoders/basis/       copied from the installed `three`, served from our origin
└─ manifest.json                          what the game reads (schema: packages/shared/src/assetManifest.ts)
```

The class comes from the folder. The name must be kebab-case and start with its class:
`area/area-nave.glb`, `prop/prop-pew.glb`, `decor/decor-fountain.glb`, `avatar/avatar-base.glb`,
`fx/fx-glow.glb`. An area may have a sidecar `area/area-nave.lightmap.png` (resized to at most
1024, power of two, encoded to KTX2). Only `area-courtyard` is in the `initial` download group.

| Class    | Triangles | Materials | Texture | File size |
| -------- | --------- | --------- | ------- | --------- |
| `area`   | 60,000    | 4         | 1024    | 1.5 MB    |
| `prop`   | 10,000    | 1         | 1024    | 500 KB    |
| `decor`  | 10,000    | 1         | 1024    | 300 KB    |
| `avatar` | 5,000     | 1         | 512 (*) | 400 KB    |
| `fx`     | 10,000    | 1         | 256     | 100 KB    |

(*) An avatar atlas is optional (without one it draws with vertex colors) but must be exactly
512x512; for the other classes the texture size is a maximum.

The table is `classes.ts`. The avatar is also checked against its contract (eight clips, three
`outfit_N` meshes with `_OUTFIT_MASK`, bones, height), and every model against the shared layout.

## Models built from kits (Specs 43, 44)

`npm run assets:kits` puts models together from the CC0 Kenney pieces in `assets-src/kits/<pack>/` (only the used
`.glb` files, the town colormap and each `License.txt`) and writes `assets-src/export/`. Run `assets:build` after it.

- A recipe (`kits/recipes/*.ts`) lists pieces with the size they are stretched to and the place of their floor center.
  Tuning a model is a number change there. Never edit `assets-src/export/` by hand.
- Every source color maps to a `PALETTE` swatch and becomes vertex color: no textures, so no `toktx`. Furniture and
  nature colors go by material name; town colors are sampled from the colormap and grouped in `kits/colors.ts`. An
  unknown color stops the build with its name.
- One mesh per recipe entry, one lit material, same inputs give the same bytes.
- An area has a `floor` mesh (slab and anything flat on it) and one mesh with the rest. The game casts no shadow from
  `floor`; thin ground detail in the other mesh comes out striped.

## The avatar (Spec 48)

`npm run assets:avatar` writes `assets-src/export/avatar/avatar-base.glb`. The skeleton and clips come
from KayKit's CC0 packs in `assets-src/kits/characters/`; `avatar/meshes.ts` generates the head and the
three outfits, colored by vertex colors, so no `toktx`. `avatar/build.ts` names the pack clip used for
each game clip; `avatar/poses.ts` poses `pray` and `kneel`, which the pack lacks, by the direction
each limb points. Run `assets:build` after it.

## Commands (from the repo root)

```
npm run assets:kits     # assets-src/kits -> assets-src/export
npm run assets:avatar   # the avatar -> assets-src/export/avatar
npm run assets:build    # read assets-src/export, write public/assets (run twice: same bytes)
npm run assets:check    # budget and consistency check, exit 1 with one line per violation
```

`assets:check` prints lines like
`FAIL models/area-nave.1a2b3c4d.glb: 70000 triangles is over the class "area" limit of 60000`.
It checks: triangles, materials, texture size, file size, Draco and KTX2 present, files that are not
in the manifest (and the reverse), the decoders, the avatar contract, the layout fit, and the
initial download (initial models + decoders + gzip JS and CSS of `apps/client/dist`, at most 15 MB).
Without `apps/client/dist` that last rule is skipped with a note: run `npm run build` first (CI does).

## What the build does

`dedup` → `prune` (keeps empty nodes such as `seat_surface` and `*_collider`, and the second UV set)
→ `weld` → `resample` (animations) → resize textures (power of two, never up, class limit) → KTX2 →
Draco. Draco keeps the avatar's joints, weights, clips and `_OUTFIT_MASK` (tested), so Meshopt is
not used. Nothing is written until every file has been made; a failure leaves the output as it was.

## Installing `toktx` (KTX2 textures)

Only needed when a source file has a texture. Without it the build stops with this message and
writes nothing. Get KTX-Software from https://github.com/KhronosGroup/KTX-Software/releases and
open a new terminal afterwards:

- **Windows:** run the `KTX-Software-<version>-Windows-x64.exe` installer; it adds `toktx` to PATH.
- **macOS:** run the `.pkg` installer, or `brew install ktx`.
- **Linux:** install the `.deb` or `.rpm` from the release page.

Check with `toktx --version`. The unit tests never need it (they use a stub).

## Dev-only flags

`npm run assets:build -- --src <dir> --out <dir>` builds a fixture set somewhere else. Both paths
must be inside the operating system's temp folder. Any other path is refused.
