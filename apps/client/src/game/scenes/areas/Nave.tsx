import { WORLD_AREAS } from "@church/shared";
import { AreaFloor } from "../AreaFloor";
import { DOOR_NAVE_CHAPEL_Z } from "../doorways";
import { GreyboxWall } from "../GreyboxWall";
import { WALL_COLOR } from "../sceneConstants";
import type { WallLine } from "../wallSegments";

const { minX, maxX, minZ, maxZ } = WORLD_AREAS.nave;

// The south wall is the courtyard's north wall, so the nave does not draw it.
const NORTH: WallLine = { along: "x", fixed: minZ, from: minX, to: maxX };
const WEST: WallLine = { along: "z", fixed: minX, from: minZ, to: maxZ };
const EAST: WallLine = {
  along: "z",
  fixed: maxX,
  from: minZ,
  to: maxZ,
  doors: [DOOR_NAVE_CHAPEL_Z],
};

export function Nave() {
  return (
    <>
      <AreaFloor area="nave" />
      <GreyboxWall line={NORTH} color={WALL_COLOR} />
      <GreyboxWall line={WEST} color={WALL_COLOR} />
      <GreyboxWall line={EAST} color={WALL_COLOR} />
    </>
  );
}
