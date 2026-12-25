import { AreaModel } from "../../assets/AreaModel";
import { AreaFloor } from "../AreaFloor";
import { AreaWalls, type WallSpec } from "../AreaWalls";
import { NAVE_LINES } from "../churchWalls";
import { CHURCH_WALL_HEIGHT, WALL_COLOR } from "../sceneConstants";

// The south wall is the courtyard's north wall, so the nave does not draw it.
const WALLS: readonly WallSpec[] = NAVE_LINES.map((line) => ({
  line,
  color: WALL_COLOR,
  height: CHURCH_WALL_HEIGHT,
}));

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
