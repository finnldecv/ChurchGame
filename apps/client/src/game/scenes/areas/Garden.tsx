import { WORLD_AREAS } from "@church/shared";
import { AreaModel } from "../../assets/AreaModel";
import { AreaFloor } from "../AreaFloor";
import { AreaWalls, type WallSpec } from "../AreaWalls";
import { LOW_WALL_COLOR, LOW_WALL_HEIGHT } from "../sceneConstants";
import type { WallLine } from "../wallSegments";

const { minX, maxX, minZ, maxZ } = WORLD_AREAS.garden;
const courtyard = WORLD_AREAS.courtyard;

// The courtyard's south wall covers the shared edge. The garden only closes the
// strips on either side of it.
const LINES: readonly WallLine[] = [
  { along: "x", fixed: minZ, from: minX, to: courtyard.minX },
  { along: "x", fixed: minZ, from: courtyard.maxX, to: maxX },
  { along: "x", fixed: maxZ, from: minX, to: maxX },
  { along: "z", fixed: minX, from: minZ, to: maxZ },
  { along: "z", fixed: maxX, from: minZ, to: maxZ },
];
const WALLS: readonly WallSpec[] = LINES.map((line) => ({
  line,
  color: LOW_WALL_COLOR,
  height: LOW_WALL_HEIGHT,
}));

export function Garden() {
  return (
    <>
      <AreaWalls walls={WALLS} part="collider" />
      <AreaModel
        area="garden"
        fallback={
          <>
            <AreaFloor area="garden" />
            <AreaWalls walls={WALLS} part="visual" />
          </>
        }
      />
    </>
  );
}
