import { WORLD_AREAS } from "@church/shared";
import { AreaModel } from "../../assets/AreaModel";
import { AreaFloor } from "../AreaFloor";
import { AreaWalls, type WallSpec } from "../AreaWalls";
import { DOOR_COURTYARD_GARDEN_X, DOOR_COURTYARD_NAVE_X } from "../doorways";
import { LOW_WALL_COLOR, LOW_WALL_HEIGHT, WALL_COLOR } from "../sceneConstants";

const { minX, maxX, minZ, maxZ } = WORLD_AREAS.courtyard;

// The north wall is the church facade and owns the courtyard-to-nave doorway.
const WALLS: readonly WallSpec[] = [
  {
    line: { along: "x", fixed: minZ, from: minX, to: maxX, doors: [DOOR_COURTYARD_NAVE_X] },
    color: WALL_COLOR,
  },
  {
    line: { along: "x", fixed: maxZ, from: minX, to: maxX, doors: [DOOR_COURTYARD_GARDEN_X] },
    color: LOW_WALL_COLOR,
    height: LOW_WALL_HEIGHT,
  },
  {
    line: { along: "z", fixed: minX, from: minZ, to: maxZ },
    color: LOW_WALL_COLOR,
    height: LOW_WALL_HEIGHT,
  },
  {
    line: { along: "z", fixed: maxX, from: minZ, to: maxZ },
    color: LOW_WALL_COLOR,
    height: LOW_WALL_HEIGHT,
  },
];

// Colliders are always built from the shared layout; the model (or the grey-box) is only the look.
export function Courtyard() {
  return (
    <>
      <AreaWalls walls={WALLS} part="collider" />
      <AreaModel
        area="courtyard"
        fallback={
          <>
            <AreaFloor area="courtyard" />
            <AreaWalls walls={WALLS} part="visual" />
          </>
        }
      />
    </>
  );
}
