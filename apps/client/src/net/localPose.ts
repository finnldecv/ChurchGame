import type { MovementSender, LocalPose } from "./movementSender";

// The sender of the current room, set by `connection.ts` while joined. `game/` talks to the
// network only through these functions (invariant 5).
let active: MovementSender | undefined;

export function setActiveSender(sender: MovementSender | undefined): void {
  active = sender;
}

/** Called every frame by the broadcaster. Does nothing when not joined. */
export function sendLocalPose(delta: number, pose: LocalPose): void {
  active?.tick(delta, pose);
}

/** The local body was teleported to `target` (feet position), e.g. a respawn. */
export function notifyLocalTeleport(target: { x: number; y: number; z: number }): void {
  active?.expectPose(target, true);
}
