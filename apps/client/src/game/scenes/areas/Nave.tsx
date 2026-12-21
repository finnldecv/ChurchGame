import { WORLD_AREAS } from "@church/shared";
import { AreaModel } from "../../assets/AreaModel";
import { AreaFloor } from "../AreaFloor";
import { AreaWalls, type WallSpec } from "../AreaWalls";
import { DOOR_NAVE_CHAPEL_Z } from "../doorways";
import { WALL_COLOR } from "../sceneConstants";

const { minX, maxX, minZ, maxZ } = WORLD_AREAS.nave;

// The south wall is the courtyard's north wall, so the nave does not draw it.
const WALLS: readonly WallSpec[] = [
  { line: { along: "x", fixed: minZ, from: minX, to: maxX }, color: WALL_COLOR },
  { line: { along: "z", fixed: minX, from: minZ, to: maxZ }, color: WALL_COLOR },
  {
    line: { along: "z", fixed: maxX, from: minZ, to: maxZ, doors: [DOOR_NAVE_CHAPEL_Z] },
    color: WALL_COLOR,
  },
];

export function Nave() {
  return (
    <>
      <AreaWalls walls={WALLS} part="collider" />
      <AreaModel
        area="nave"
        fallback={
          <>
            <AreaFloor area="nave" />
            <AreaWalls walls={WALLS} part="visual" />
          </>
        }
      />
    </>
  );
}
