import { existsSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Document, NodeIO, type Node, type Primitive } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import sharp from "sharp";
import { hexToRgb, PALETTE, type PaletteName } from "../../../apps/client/src/game/scenes/palette";
import { colorFamily, toHex } from "./colors";
import { RECIPES } from "./recipes";
import type { BoxPart, ColorMap, GablePart, Part, PiecePart, Recipe, Vec3 } from "./types";

// `npm run assets:kits` (Spec 43): puts game models together from the CC0 kit pieces in
// `assets-src/kits/` and writes them to `assets-src/export/`, the pipeline's input. One material,
// vertex colors from the palette, no textures. Same inputs, same bytes.

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
export const KITS_DIR = path.join(repoRoot, "assets-src/kits");
export const EXPORT_DIR = path.join(repoRoot, "assets-src/export");

export class KitError extends Error {}

/** Flat arrays of one triangle soup: 3 positions, 3 normals and 3 colors per vertex. */
interface Soup {
  positions: number[];
  normals: number[];
  colors: number[];
}

const emptySoup = (): Soup => ({ positions: [], normals: [], colors: [] });

function inside(root: string, relative: string): string {
  const target = path.resolve(root, relative);
  const back = path.relative(path.resolve(root), target);
  if (back === "" || back.startsWith("..") || path.isAbsolute(back)) {
    throw new KitError(`${relative} is outside ${root}`);
  }
  return target;
}

export function outputPath(exportDir: string, output: string): string {
  return inside(exportDir, output);
}

const srgbToLinear = (channel: number) => {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};

function swatch(name: PaletteName): number[] {
  return hexToRgb(PALETTE[name]).map(srgbToLinear);
}

export const createKitIo = () => new NodeIO().registerExtensions(ALL_EXTENSIONS);

const io = createKitIo();

function applyTrim(soup: Soup, above: number, color: number[]): void {
  for (let at = 0; at < soup.positions.length; at += 9) {
    if ([1, 4, 7].every((y) => soup.positions[at + y]! > above)) {
      for (let corner = 0; corner < 9; corner++) soup.colors[at + corner] = color[corner % 3]!;
    }
  }
}

interface Image {
  data: Buffer;
  width: number;
  height: number;
}

/** One source vertex per corner of every triangle, in world space, with its mapped color. */
async function readPiece(file: string, piece: string, map: ColorMap): Promise<Soup> {
  if (!existsSync(file)) throw new KitError(`missing kit piece ${piece}`);
  const document = await io.read(file);
  const soup = emptySoup();
  const images = new Map<object, Image>();
  const nodes: Node[] = [];
  for (const scene of document.getRoot().listScenes()) scene.traverse((node) => nodes.push(node));

  const mapped = (key: string): number[] => {
    const name = map[key];
    if (!name) throw new KitError(`${piece}: no palette color for source color "${key}"`);
    return swatch(name);
  };

  const colorAt = async (primitive: Primitive): Promise<(vertex: number) => number[]> => {
    const material = primitive.getMaterial();
    if (!material) throw new KitError(`${piece}: a mesh without a material has no color`);
    const texture = material.getBaseColorTexture();
    if (!texture) {
      const color = mapped(material.getName());
      return () => color;
    }
    let image = images.get(texture);
    if (!image) {
      const raw = await sharp(texture.getImage()!)
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
      image = { data: raw.data, width: raw.info.width, height: raw.info.height };
      images.set(texture, image);
    }
    const info = material.getBaseColorTextureInfo()!;
    const transform = info.getExtension("KHR_texture_transform") as {
      getScale(): [number, number];
      getOffset(): [number, number];
    } | null;
    const [sx, sy] = transform?.getScale() ?? [1, 1];
    const [ox, oy] = transform?.getOffset() ?? [0, 0];
    const uv = primitive.getAttribute("TEXCOORD_0")!;
    const { data, width, height } = image;
    return (vertex) => {
      const [u, v] = uv.getElement(vertex, [0, 0]) as [number, number];
      const wrap = (value: number, size: number) =>
        Math.min(size - 1, Math.floor((value - Math.floor(value)) * size));
      const at = (wrap(v * sy + oy, height) * width + wrap(u * sx + ox, width)) * 4;
      const sample = [data[at]!, data[at + 1]!, data[at + 2]!];
      const family = colorFamily(sample);
      return mapped(family ?? toHex(sample));
    };
  };

  for (const node of nodes) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    const m = node.getWorldMatrix();
    // The inverse transpose of the upper 3x3, up to a factor: the cross products of its columns.
    const column = (i: number) => [m[i * 4]!, m[i * 4 + 1]!, m[i * 4 + 2]!];
    const cross = (a: number[], b: number[]) => [
      a[1]! * b[2]! - a[2]! * b[1]!,
      a[2]! * b[0]! - a[0]! * b[2]!,
      a[0]! * b[1]! - a[1]! * b[0]!,
    ];
    const n = [
      cross(column(1), column(2)),
      cross(column(2), column(0)),
      cross(column(0), column(1)),
    ];
    for (const primitive of mesh.listPrimitives()) {
      const color = await colorAt(primitive);
      const position = primitive.getAttribute("POSITION")!;
      const normal = primitive.getAttribute("NORMAL")!;
      const indices = primitive.getIndices();
      const count = indices ? indices.getCount() : position.getCount();
      for (let i = 0; i < count; i++) {
        const vertex = indices ? indices.getScalar(i) : i;
        const p = position.getElement(vertex, [0, 0, 0]) as number[];
        const q = normal.getElement(vertex, [0, 0, 0]) as number[];
        for (let axis = 0; axis < 3; axis++) {
          soup.positions.push(
            m[axis]! * p[0]! + m[4 + axis]! * p[1]! + m[8 + axis]! * p[2]! + m[12 + axis]!,
          );
          soup.normals.push(n[0]![axis]! * q[0]! + n[1]![axis]! * q[1]! + n[2]![axis]! * q[2]!);
        }
        soup.colors.push(...color(vertex));
      }
    }
  }
  return soup;
}

/** Scales, turns about Y and moves a soup, and writes it onto `out` with unit normals. */
function place(out: Soup, soup: Soup, scale: Vec3, shift: Vec3, rotY: number, at: Vec3): void {
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  for (let i = 0; i < soup.positions.length; i += 3) {
    const x = (soup.positions[i]! + shift[0]) * scale[0];
    const y = (soup.positions[i + 1]! + shift[1]) * scale[1];
    const z = (soup.positions[i + 2]! + shift[2]) * scale[2];
    out.positions.push(x * cos + z * sin + at[0], y + at[1], -x * sin + z * cos + at[2]);
    const nx = soup.normals[i]! / scale[0];
    const ny = soup.normals[i + 1]! / scale[1];
    const nz = soup.normals[i + 2]! / scale[2];
    const length = Math.hypot(nx, ny, nz) || 1;
    out.normals.push((nx * cos + nz * sin) / length, ny / length, (-nx * sin + nz * cos) / length);
  }
  for (const value of soup.colors) out.colors.push(value);
}

async function addPiece(out: Soup, part: PiecePart, kitsDir: string): Promise<void> {
  const soup = await readPiece(inside(kitsDir, part.piece), part.piece, part.colors);
  if (part.tiltX) {
    const cos = Math.cos(part.tiltX);
    const sin = Math.sin(part.tiltX);
    for (const list of [soup.positions, soup.normals]) {
      for (let i = 0; i < list.length; i += 3) {
        const y = list[i + 1]!;
        const z = list[i + 2]!;
        list[i + 1] = y * cos - z * sin;
        list[i + 2] = y * sin + z * cos;
      }
    }
  }
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  soup.positions.forEach((value, i) => {
    min[i % 3] = Math.min(min[i % 3]!, value);
    max[i % 3] = Math.max(max[i % 3]!, value);
  });
  const scale = [0, 1, 2].map((axis) => {
    const extent = max[axis]! - min[axis]!;
    return extent > 1e-6 ? part.size[axis]! / extent : 1;
  }) as unknown as Vec3;
  const shift: Vec3 = [-(min[0]! + max[0]!) / 2, -min[1]!, -(min[2]! + max[2]!) / 2];
  place(out, soup, scale, shift, part.rotY ?? 0, part.at);
}

/** Adds flat-shaded faces; each face is a list of corners, counter-clockwise from outside. */
function faces(soup: Soup, list: number[][][], color: number[]): void {
  for (const face of list) {
    const [a, b, c] = face as [number[], number[], number[]];
    const u = [b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!];
    const v = [c[0]! - a[0]!, c[1]! - a[1]!, c[2]! - a[2]!];
    const n = [
      u[1]! * v[2]! - u[2]! * v[1]!,
      u[2]! * v[0]! - u[0]! * v[2]!,
      u[0]! * v[1]! - u[1]! * v[0]!,
    ];
    const length = Math.hypot(...n) || 1;
    for (let i = 2; i < face.length; i++) {
      for (const corner of [face[0]!, face[i - 1]!, face[i]!]) {
        soup.positions.push(...corner);
        soup.normals.push(n[0]! / length, n[1]! / length, n[2]! / length);
        soup.colors.push(...color);
      }
    }
  }
}

function addBox(out: Soup, part: BoxPart): void {
  const [w, h, d] = part.box;
  const x = w / 2;
  const z = d / 2;
  const soup = emptySoup();
  faces(
    soup,
    [
      [
        [-x, 0, z],
        [x, 0, z],
        [x, h, z],
        [-x, h, z],
      ],
      [
        [x, 0, -z],
        [-x, 0, -z],
        [-x, h, -z],
        [x, h, -z],
      ],
      [
        [x, 0, z],
        [x, 0, -z],
        [x, h, -z],
        [x, h, z],
      ],
      [
        [-x, 0, -z],
        [-x, 0, z],
        [-x, h, z],
        [-x, h, -z],
      ],
      [
        [-x, h, z],
        [x, h, z],
        [x, h, -z],
        [-x, h, -z],
      ],
      [
        [-x, 0, -z],
        [x, 0, -z],
        [x, 0, z],
        [-x, 0, z],
      ],
    ],
    swatch(part.color),
  );
  place(out, soup, [1, 1, 1], [0, 0, 0], part.rotY ?? 0, part.at);
}

function addGable(out: Soup, part: GablePart): void {
  const [w, rise, d] = part.gable;
  const x = w / 2;
  const z = d / 2;
  const soup = emptySoup();
  faces(
    soup,
    [
      [
        [-x, 0, z],
        [x, 0, z],
        [0, rise, z],
      ],
      [
        [x, 0, -z],
        [-x, 0, -z],
        [0, rise, -z],
      ],
      [
        [x, 0, z],
        [x, 0, -z],
        [0, rise, -z],
        [0, rise, z],
      ],
      [
        [-x, 0, -z],
        [-x, 0, z],
        [0, rise, z],
        [0, rise, -z],
      ],
      [
        [-x, 0, -z],
        [x, 0, -z],
        [x, 0, z],
        [-x, 0, z],
      ],
    ],
    swatch(part.color),
  );
  place(out, soup, [1, 1, 1], [0, 0, 0], part.rotY ?? 0, part.at);
}

async function addPart(out: Soup, part: Part, kitsDir: string): Promise<void> {
  if ("piece" in part) await addPiece(out, part, kitsDir);
  else if ("gable" in part) addGable(out, part);
  else addBox(out, part);
}

/** One recipe to the bytes of one `.glb`. */
export async function convertRecipe(recipe: Recipe, kitsDir: string): Promise<Uint8Array> {
  const document = new Document();
  const buffer = document.createBuffer();
  const material = document
    .createMaterial("kit-palette")
    .setRoughnessFactor(0.9)
    .setMetallicFactor(0);
  const scene = document.createScene();
  const vec3 = (data: number[]) =>
    document.createAccessor().setType("VEC3").setArray(new Float32Array(data)).setBuffer(buffer);

  for (const { name, parts } of recipe.meshes) {
    const soup = emptySoup();
    for (const part of parts) await addPart(soup, part, kitsDir);
    if (recipe.trim) applyTrim(soup, recipe.trim.above, swatch(recipe.trim.color));
    const primitive = document
      .createPrimitive()
      .setMaterial(material)
      .setAttribute("POSITION", vec3(soup.positions))
      .setAttribute("NORMAL", vec3(soup.normals))
      .setAttribute("COLOR_0", vec3(soup.colors))
      .setIndices(
        document
          .createAccessor()
          .setType("SCALAR")
          .setArray(Uint32Array.from({ length: soup.positions.length / 3 }, (_, i) => i))
          .setBuffer(buffer),
      );
    const mesh = document.createMesh(name).addPrimitive(primitive);
    scene.addChild(document.createNode(name).setMesh(mesh));
  }
  for (const empty of recipe.empties ?? []) {
    scene.addChild(document.createNode(empty.name).setTranslation([...empty.at]));
  }
  return io.writeBinary(document);
}

async function main(): Promise<number> {
  // Make everything before writing anything, so a failure leaves the folder as it was.
  const files: { file: string; output: string; bytes: Uint8Array }[] = [];
  for (const recipe of RECIPES) {
    const bytes = await convertRecipe(recipe, KITS_DIR);
    files.push({ file: outputPath(EXPORT_DIR, recipe.output), output: recipe.output, bytes });
  }
  for (const { file, output, bytes } of files) {
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, bytes);
    console.log(`  ${output}  ${bytes.length} bytes`);
  }
  console.log(`assets:kits: ${files.length} model(s) written`);
  return 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().then(
    (code) => process.exit(code),
    (error: unknown) => {
      console.error(error instanceof KitError ? `assets:kits stopped: ${error.message}` : error);
      process.exit(1);
    },
  );
}
