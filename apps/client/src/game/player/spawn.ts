import { PLAYER_HEIGHT, SPAWN_POINT } from "@church/shared";

// The body origin is the capsule center, so lift it by half the height.
// ecctrl then settles the capsule onto its float height above the floor.
export const PLAYER_SPAWN_POSITION = {
  x: SPAWN_POINT.x,
  y: SPAWN_POINT.y + PLAYER_HEIGHT / 2,
  z: SPAWN_POINT.z,
};
