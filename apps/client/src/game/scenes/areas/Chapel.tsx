import { AreaModel } from "../../assets/AreaModel";
import { AreaFloor } from "../AreaFloor";
import { AreaWalls, type WallSpec } from "../AreaWalls";
import { CHAPEL_LINES } from "../churchWalls";
import { CHURCH_WALL_HEIGHT, WALL_COLOR } from "../sceneConstants";

// The west wall is the nave's east wall, which holds the doorway.
const WALLS: readonly WallSpec[] = CHAPEL_LINES.map((line) => ({
  line,
  color: WALL_COLOR,
  height: CHURCH_WALL_HEIGHT,
}));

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
