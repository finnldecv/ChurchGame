import { WORLD_AREAS } from "@church/shared";
import { AreaFloor } from "../AreaFloor";
import { GreyboxWall } from "../GreyboxWall";
import { WALL_COLOR } from "../sceneConstants";
import type { WallLine } from "../wallSegments";

const { minX, maxX, minZ, maxZ } = WORLD_AREAS.chapel;

// The west wall is the nave's east wall, which holds the doorway.
const NORTH: WallLine = { along: "x", fixed: minZ, from: minX, to: maxX };
const SOUTH: WallLine = { along: "x", fixed: maxZ, from: minX, to: maxX };
const EAST: WallLine = { along: "z", fixed: maxX, from: minZ, to: maxZ };

export function Chapel() {
  return (
    <>
      <AreaFloor area="chapel" />
      <GreyboxWall line={NORTH} color={WALL_COLOR} />
      <GreyboxWall line={SOUTH} color={WALL_COLOR} />
      <GreyboxWall line={EAST} color={WALL_COLOR} />
    </>
  );
}
