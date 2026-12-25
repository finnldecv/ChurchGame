// The avatar's shapes (Spec 48), in the mannequin's own units (2.2 tall, feet at y = 0, facing +Z,
// arms out in a T pose). Everything is a loft: rings of points joined into quads.
// `outfit_1` is the priest, `outfit_2` the nun, `outfit_3` plain clothes.

type Vec3 = [number, number, number];
type Weights = [bone: string, weight: number][];
type Skinning = (point: Vec3) => Weights;

export interface Mesh {
  positions: number[];
  normals: number[];
  colors: number[];
  mask: number[];
  weights: Weights[];
  indices: number[];
}

const SEGMENTS = 16;

const linear = (hex: string): Vec3 =>
  [1, 3, 5].map((at) => {
    const c = parseInt(hex.slice(at, at + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as Vec3;

export const AVATAR_COLORS = {
  skin: "#F2C9A0",
  hair: "#2A2422",
  eye: "#2E2A2A",
  blush: "#EC9484",
  lip: "#C9775F",
  white: "#F4F2EE",
  grey: "#B8B8BC",
  shoe: "#1C1A1C",
  /** A light neutral for every part the outfit color tints, so the color reads true. */
  cloth: "#E8E4DC",
  trousers: "#5A544C",
} as const;

type ColorName = keyof typeof AVATAR_COLORS;

const emptyMesh = (): Mesh => ({
  positions: [],
  normals: [],
  colors: [],
  mask: [],
  weights: [],
  indices: [],
});

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

interface LoftOptions {
  color: ColorName;
  skin: Skinning;
  /** True where the player's outfit color tints this part. */
  tinted?: boolean;
  /** The last point of a ring joins the first. */
  closed?: boolean;
  /** Skips the quad whose middle this accepts (an opening). */
  cut?: (middle: Vec3) => boolean;
}

/** Joins rings of equal length. Normals are smooth within one loft. */
function loft(mesh: Mesh, rings: Vec3[][], options: LoftOptions): void {
  const first = mesh.positions.length / 3;
  const width = rings[0]!.length;
  const color = linear(AVATAR_COLORS[options.color]);
  const sums: Vec3[] = [];
  for (const ring of rings) {
    for (const point of ring) {
      mesh.positions.push(...point);
      mesh.colors.push(...color);
      mesh.mask.push(options.tinted ? 1 : 0);
      mesh.weights.push(options.skin(point));
      sums.push([0, 0, 0]);
    }
  }
  const at = (row: number, column: number) => row * width + (column % width);
  const point = (i: number) => rings[Math.floor(i / width)]![i % width]!;
  const triangle = (a: number, b: number, c: number) => {
    const n = cross(sub(point(b), point(a)), sub(point(c), point(a)));
    if (Math.hypot(...n) < 1e-9) return; // a pole
    mesh.indices.push(first + a, first + b, first + c);
    for (const i of [a, b, c]) for (const k of [0, 1, 2] as const) sums[i]![k] += n[k];
  };
  const columns = options.closed === false ? width - 1 : width;
  for (let row = 0; row < rings.length - 1; row++) {
    for (let column = 0; column < columns; column++) {
      const corners = [
        at(row, column),
        at(row, column + 1),
        at(row + 1, column + 1),
        at(row + 1, column),
      ] as const;
      if (options.cut) {
        const middle = [0, 1, 2].map(
          (k) => corners.reduce((sum, i) => sum + point(i)[k]!, 0) / 4,
        ) as Vec3;
        if (options.cut(middle)) continue;
      }
      triangle(corners[0], corners[1], corners[2]);
      triangle(corners[0], corners[2], corners[3]);
    }
  }
  for (const n of sums) {
    const length = Math.hypot(...n) || 1;
    mesh.normals.push(n[0] / length, n[1] / length, n[2] / length);
  }
}

/** A level ring. Angles start at the back and run counter-clockwise seen from above. */
function ring(y: number, rx: number, rz: number, center: [number, number] = [0, 0]): Vec3[] {
  return Array.from({ length: SEGMENTS }, (_, i) => {
    const a = Math.PI + (i / SEGMENTS) * Math.PI * 2;
    return [center[0] + Math.sin(a) * rx, y, center[1] + Math.cos(a) * rz];
  });
}

/** An ellipsoid from the bottom up, optionally only above `from` (-1 bottom, 1 top). */
function ball(center: Vec3, radius: Vec3, rows = 10, from = -1): Vec3[][] {
  const start = Math.asin(from);
  return Array.from({ length: rows + 1 }, (_, row) => {
    const lat = start + (row / rows) * (Math.PI / 2 - start);
    const y = center[1] + Math.sin(lat) * radius[1];
    return ring(y, Math.cos(lat) * radius[0], Math.cos(lat) * radius[2], [center[0], center[2]]);
  });
}

const clamp = (v: number) => Math.min(1, Math.max(0, v));

/**
 * A cap over an ellipsoid with a clean lower edge: `edge` gives the height where each column
 * starts, from the angle off the front (0) to the back (PI).
 */
function cap(center: Vec3, radius: Vec3, edge: (angle: number) => number): Vec3[][] {
  const columns = 40;
  const rows = 10;
  return Array.from({ length: rows + 1 }, (_, row) =>
    Array.from({ length: columns }, (_, i): Vec3 => {
      const a = Math.PI + (i / columns) * Math.PI * 2;
      const off = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
      const from = Math.asin(Math.max(-1, Math.min(1, (edge(off) - center[1]) / radius[1])));
      const lat = from + (row / rows) * (Math.PI / 2 - from);
      return [
        center[0] + Math.sin(a) * Math.cos(lat) * radius[0],
        center[1] + Math.sin(lat) * radius[1],
        center[2] + Math.cos(a) * Math.cos(lat) * radius[2],
      ];
    }),
  );
}

/** A rounded face opening: `top` in front, falling to `bottom` at `width` radians to each side. */
const frame = (width: number, top: number, bottom: number) => (angle: number) =>
  angle >= width ? bottom : bottom + (top - bottom) * (1 - (angle / width) ** 4) ** 0.25;
const blend = (a: string, b: string, t: number): Weights => [
  [a, 1 - clamp(t)],
  [b, clamp(t)],
];
const only =
  (bone: string): Skinning =>
  () => [[bone, 1]];
const head = only("head");

const torso: Skinning = ([, y]) =>
  y < 0.8 ? blend("hips", "spine", (y - 0.55) / 0.2) : blend("spine", "chest", (y - 0.85) / 0.2);

/** A long skirt: hips at the top, lower down it follows the leg on each side. */
const skirt: Skinning = ([x, y]) => {
  if (y >= 0.55) return torso([x, y, 0]);
  const left = clamp(0.5 + x / 0.3);
  // Only partly, so the hem swings without tearing open.
  const leg = 0.6 * clamp((0.55 - y) / 0.25);
  const bone = y < 0.29 ? "lowerleg" : "upperleg";
  return [
    ["hips", 1 - leg],
    [`${bone}.l`, leg * left],
    [`${bone}.r`, leg * (1 - left)],
  ];
};

const SIDES = [
  ["l", 1],
  ["r", -1],
] as const;

/** The arm lies along X at y 1.107: shoulder 0.21, elbow 0.45, wrist 0.71. */
const arm =
  (side: string): Skinning =>
  ([x]) => {
    const reach = Math.abs(x);
    if (reach < 0.3) return blend("chest", `upperarm.${side}`, (reach - 0.18) / 0.12);
    return blend(`upperarm.${side}`, `lowerarm.${side}`, (reach - 0.4) / 0.1);
  };

function sleeves(mesh: Mesh): void {
  for (const [side, sign] of SIDES) {
    const rings = [
      [0.14, 0.13],
      [0.3, 0.11],
      [0.4, 0.105],
      [0.5, 0.105],
      [0.62, 0.11],
      [0.74, 0.125],
      [0.74, 0],
    ].map(([x, r]) =>
      Array.from({ length: 12 }, (_, i): Vec3 => {
        const a = (i / 12) * Math.PI * 2;
        return [sign * x!, 1.107 + Math.cos(a) * r!, Math.sin(a) * r! * sign];
      }),
    );
    loft(mesh, rings, { color: "cloth", tinted: true, skin: arm(side) });
  }
}

/** Body of a garment from the neck down to `hem`, flaring a little. */
function gown(mesh: Mesh, hem: number, skin: Skinning): void {
  const rows: [y: number, rx: number, rz: number][] = [
    [1.22, 0.1, 0.09],
    [1.19, 0.2, 0.15],
    [1.1, 0.25, 0.19],
    [0.95, 0.24, 0.19],
    [0.78, 0.23, 0.18],
    [0.66, 0.25, 0.2],
    [0.55, 0.27, 0.21],
    [0.45, 0.28, 0.22],
    [0.36, 0.29, 0.23],
    [0.29, 0.3, 0.23],
    [0.2, 0.31, 0.24],
    [hem, 0.32, 0.25],
  ];
  const used = rows.filter(([y]) => y >= hem);
  loft(
    mesh,
    used.map(([y, rx, rz]) => ring(y, rx, rz)),
    { color: "cloth", tinted: true, skin },
  );
}

function hair(mesh: Mesh): void {
  const edge = frame(1.25, 1.97, 1.5);
  loft(mesh, cap([0, 1.68, -0.02], [0.53, 0.52, 0.5], edge), { color: "hair", skin: head });
}

function body(): Mesh {
  const mesh = emptyMesh();
  const skin = { color: "skin" as const, skin: head };
  loft(mesh, ball([0, 1.64, 0], [0.5, 0.5, 0.46], 14), skin);
  for (const sign of [-1, 1]) {
    loft(mesh, ball([sign * 0.47, 1.6, 0], [0.06, 0.1, 0.07], 6), skin);
    loft(mesh, ball([sign * 0.18, 1.62, 0.44], [0.055, 0.07, 0.03], 6), {
      color: "eye",
      skin: head,
    });
    loft(mesh, ball([sign * 0.18, 1.75, 0.435], [0.075, 0.018, 0.02], 4), {
      color: "hair",
      skin: head,
    });
    loft(mesh, ball([sign * 0.29, 1.5, 0.385], [0.075, 0.045, 0.02], 4), {
      color: "blush",
      skin: head,
    });
  }
  loft(mesh, ball([0, 1.45, 0.425], [0.06, 0.018, 0.02], 4), { color: "lip", skin: head });
  for (const [side, sign] of SIDES) {
    loft(mesh, ball([sign * 0.8, 1.107, 0], [0.09, 0.085, 0.085], 8), {
      color: "skin",
      skin: only(`hand.${side}`),
    });
    loft(mesh, ball([sign * 0.17, 0.02, 0.04], [0.12, 0.13, 0.19], 6, -0.15), {
      color: "shoe",
      skin: only(`foot.${side}`),
    });
  }
  return mesh;
}

/** A long cassock with a grey collar. */
function priest(): Mesh {
  const mesh = emptyMesh();
  gown(mesh, 0.16, skirt);
  sleeves(mesh);
  loft(mesh, [ring(1.1, 0.262, 0.202), ring(1.17, 0.235, 0.19), ring(1.21, 0.16, 0.14)], {
    color: "grey",
    skin: only("chest"),
  });
  hair(mesh);
  return mesh;
}

/** A long dress, a white shoulder cape, a white coif under a veil. */
function nun(): Mesh {
  const mesh = emptyMesh();
  gown(mesh, 0.1, skirt);
  sleeves(mesh);
  loft(mesh, [ring(0.98, 0.35, 0.26), ring(1.1, 0.32, 0.24), ring(1.21, 0.17, 0.15)], {
    color: "white",
    skin: only("chest"),
  });
  loft(mesh, cap([0, 1.66, -0.01], [0.545, 0.515, 0.505], frame(0.95, 1.96, 1.2)), {
    color: "white",
    skin: head,
  });
  loft(mesh, cap([0, 1.68, -0.04], [0.585, 0.52, 0.535], frame(1.2, 2.04, 1.6)), {
    color: "cloth",
    tinted: true,
    skin: head,
  });
  // The veil's fall: an open curtain behind, from the ears to the shoulders.
  const curtain = [
    [1.13, 0.62, 0.42],
    [1.35, 0.6, 0.46],
    [1.63, 0.585, 0.535],
  ].map(([y, rx, rz]) =>
    Array.from({ length: 13 }, (_, i): Vec3 => {
      const a = Math.PI * (0.48 + (i / 12) * 1.04);
      return [Math.sin(a) * rx!, y!, -0.04 + Math.cos(a) * rz!];
    }),
  );
  loft(mesh, curtain, {
    color: "cloth",
    tinted: true,
    closed: false,
    skin: ([, y]) => blend("chest", "head", (y - 1.2) / 0.3),
  });
  return mesh;
}

/** Plain clothes; only the shirt takes the outfit color. */
function plain(): Mesh {
  const mesh = emptyMesh();
  gown(mesh, 0.55, torso);
  sleeves(mesh);
  for (const [side, sign] of SIDES) {
    const rings = (
      [
        [0.62, 0.15],
        [0.45, 0.13],
        [0.29, 0.12],
        [0.1, 0.11],
      ] as const
    ).map(([y, r]) => ring(y, r, r, [sign * 0.13, 0]));
    loft(mesh, rings, {
      color: "trousers",
      skin: ([, y]) => blend(`upperleg.${side}`, `lowerleg.${side}`, (0.34 - y) / 0.1),
    });
  }
  hair(mesh);
  return mesh;
}

export function buildMeshes(): Record<string, Mesh> {
  return { "avatar-body": body(), outfit_1: priest(), outfit_2: nun(), outfit_3: plain() };
}
