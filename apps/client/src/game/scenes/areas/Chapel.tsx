import { WORLD_AREAS } from "@church/shared";
import { AreaModel } from "../../assets/AreaModel";
import { AreaFloor } from "../AreaFloor";
import { AreaWalls, type WallSpec } from "../AreaWalls";
import { WALL_COLOR } from "../sceneConstants";

const { minX, maxX, minZ, maxZ } = WORLD_AREAS.chapel;

// The west wall is the nave's east wall, which holds the doorway.
const WALLS: readonly WallSpec[] = [
  { line: { along: "x", fixed: minZ, from: minX, to: maxX }, color: WALL_COLOR },
  { line: { along: "x", fixed: maxZ, from: minX, to: maxX }, color: WALL_COLOR },
  { line: { along: "z", fixed: maxX, from: minZ, to: maxZ }, color: WALL_COLOR },
];

export function Chapel() {
  return (
    <>
      <AreaWalls walls={WALLS} part="collider" />
      <AreaModel
        area="chapel"
        fallback={
          <>
            <AreaFloor area="chapel" />
            <AreaWalls walls={WALLS} part="visual" />
          </>
        }
      />
    </>
  );
}
