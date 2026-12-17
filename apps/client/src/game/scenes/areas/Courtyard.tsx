import { WORLD_AREAS } from "@church/shared";
import { AreaFloor } from "../AreaFloor";
import { DOOR_COURTYARD_GARDEN_X, DOOR_COURTYARD_NAVE_X } from "../doorways";
import { GreyboxWall } from "../GreyboxWall";
import { LOW_WALL_COLOR, LOW_WALL_HEIGHT, WALL_COLOR } from "../sceneConstants";
import type { WallLine } from "../wallSegments";

const { minX, maxX, minZ, maxZ } = WORLD_AREAS.courtyard;

// The north wall is the church facade and owns the courtyard-to-nave doorway.
const NORTH: WallLine = {
  along: "x",
  fixed: minZ,
  from: minX,
  to: maxX,
  doors: [DOOR_COURTYARD_NAVE_X],
};
const SOUTH: WallLine = {
  along: "x",
  fixed: maxZ,
  from: minX,
  to: maxX,
  doors: [DOOR_COURTYARD_GARDEN_X],
};
const WEST: WallLine = { along: "z", fixed: minX, from: minZ, to: maxZ };
const EAST: WallLine = { along: "z", fixed: maxX, from: minZ, to: maxZ };

export function Courtyard() {
  return (
    <>
      <AreaFloor area="courtyard" />
      <GreyboxWall line={NORTH} color={WALL_COLOR} />
      <GreyboxWall line={SOUTH} color={LOW_WALL_COLOR} height={LOW_WALL_HEIGHT} />
      <GreyboxWall line={WEST} color={LOW_WALL_COLOR} height={LOW_WALL_HEIGHT} />
      <GreyboxWall line={EAST} color={LOW_WALL_COLOR} height={LOW_WALL_HEIGHT} />
    </>
  );
}
