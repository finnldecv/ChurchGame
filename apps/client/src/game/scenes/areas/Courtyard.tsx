import { AreaModel } from "../../assets/AreaModel";
import { AreaFloor } from "../AreaFloor";
import { AreaWalls, type WallSpec } from "../AreaWalls";
import { CHURCH_FRONT_LINE, COURTYARD_LOW_LINES, FRONT_WING_LINES } from "../outdoorWalls";
import { CHURCH_WALL_HEIGHT, LOW_WALL_COLOR, LOW_WALL_HEIGHT, WALL_COLOR } from "../sceneConstants";

// The north wall is the church front, with the courtyard-to-nave doorway, and a low wing each side.
const WALLS: readonly WallSpec[] = [
  { line: CHURCH_FRONT_LINE, color: WALL_COLOR, height: CHURCH_WALL_HEIGHT },
  ...FRONT_WING_LINES.map((line) => ({ line, color: WALL_COLOR })),
  ...COURTYARD_LOW_LINES.map((line) => ({ line, color: LOW_WALL_COLOR, height: LOW_WALL_HEIGHT })),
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
