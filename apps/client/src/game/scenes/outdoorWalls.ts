import { WORLD_AREAS } from "@church/shared";
import { DOOR_COURTYARD_GARDEN_X, DOOR_COURTYARD_NAVE_X } from "./doorways";
import type { WallLine } from "./wallSegments";

// The wall lines of the two outdoor areas. Pure data: the colliders and grey-box (the area
// components) and the park models (`tools/asset-pipeline/kits`, Spec 44) read the same lines.

const courtyard = WORLD_AREAS.courtyard;
const garden = WORLD_AREAS.garden;

/** The church facade: the tall north wall of the courtyard, with the doorway to the nave. */
export const COURTYARD_FACADE_LINE: WallLine = {
  along: "x",
  fixed: courtyard.minZ,
  from: courtyard.minX,
  to: courtyard.maxX,
  doors: [DOOR_COURTYARD_NAVE_X],
};

export const COURTYARD_LOW_LINES: readonly WallLine[] = [
  {
    along: "x",
    fixed: courtyard.maxZ,
    from: courtyard.minX,
    to: courtyard.maxX,
    doors: [DOOR_COURTYARD_GARDEN_X],
  },
  { along: "z", fixed: courtyard.minX, from: courtyard.minZ, to: courtyard.maxZ },
  { along: "z", fixed: courtyard.maxX, from: courtyard.minZ, to: courtyard.maxZ },
];

// The courtyard's south wall covers the shared edge. The garden only closes the
// strips on either side of it.
export const GARDEN_LINES: readonly WallLine[] = [
  { along: "x", fixed: garden.minZ, from: garden.minX, to: courtyard.minX },
  { along: "x", fixed: garden.minZ, from: courtyard.maxX, to: garden.maxX },
  { along: "x", fixed: garden.maxZ, from: garden.minX, to: garden.maxX },
  { along: "z", fixed: garden.minX, from: garden.minZ, to: garden.maxZ },
  { along: "z", fixed: garden.maxX, from: garden.minZ, to: garden.maxZ },
];
