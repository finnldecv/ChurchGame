import { WORLD_AREAS } from "@church/shared";
import { AreaFloor } from "../AreaFloor";
import { GreyboxWall } from "../GreyboxWall";
import { LOW_WALL_COLOR, LOW_WALL_HEIGHT } from "../sceneConstants";
import type { WallLine } from "../wallSegments";

const { minX, maxX, minZ, maxZ } = WORLD_AREAS.garden;
const courtyard = WORLD_AREAS.courtyard;

// The courtyard's south wall covers the shared edge. The garden only closes the
// strips on either side of it.
const NORTH_WEST: WallLine = { along: "x", fixed: minZ, from: minX, to: courtyard.minX };
const NORTH_EAST: WallLine = { along: "x", fixed: minZ, from: courtyard.maxX, to: maxX };
const SOUTH: WallLine = { along: "x", fixed: maxZ, from: minX, to: maxX };
const WEST: WallLine = { along: "z", fixed: minX, from: minZ, to: maxZ };
const EAST: WallLine = { along: "z", fixed: maxX, from: minZ, to: maxZ };

const LINES = [NORTH_WEST, NORTH_EAST, SOUTH, WEST, EAST];

export function Garden() {
  return (
    <>
      <AreaFloor area="garden" />
      {LINES.map((line) => (
        <GreyboxWall
          key={`${line.along}-${line.fixed}-${line.from}`}
          line={line}
          color={LOW_WALL_COLOR}
          height={LOW_WALL_HEIGHT}
        />
      ))}
    </>
  );
}
