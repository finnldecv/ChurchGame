import { AreaModel } from "../../assets/AreaModel";
import { AreaFloor } from "../AreaFloor";
import { AreaWalls, type WallSpec } from "../AreaWalls";
import { GARDEN_LINES } from "../outdoorWalls";
import { LOW_WALL_COLOR, LOW_WALL_HEIGHT } from "../sceneConstants";

const WALLS: readonly WallSpec[] = GARDEN_LINES.map((line) => ({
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
