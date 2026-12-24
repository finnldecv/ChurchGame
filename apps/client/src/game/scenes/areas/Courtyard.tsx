import { AreaModel } from "../../assets/AreaModel";
import { AreaFloor } from "../AreaFloor";
import { AreaWalls, type WallSpec } from "../AreaWalls";
import { COURTYARD_FACADE_LINE, COURTYARD_LOW_LINES } from "../outdoorWalls";
import { LOW_WALL_COLOR, LOW_WALL_HEIGHT, WALL_COLOR } from "../sceneConstants";

// The north wall is the church facade and owns the courtyard-to-nave doorway.
const WALLS: readonly WallSpec[] = [
  { line: COURTYARD_FACADE_LINE, color: WALL_COLOR },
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
