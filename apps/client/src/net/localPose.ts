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

/**
 * Stops pose sends until a server `positionCorrection` arrives or `resumeLocalSends` is called.
 * `sit` uses it: a `move` still in flight must not reach the server after the seat was granted.
 */
export function pauseLocalSends(): void {
  active?.pause();
}

/** Sends again (a refused `sit`: nothing moved the body). */
export function resumeLocalSends(): void {
  active?.resume();
}

/** The local body jumps on its own (a respawn): the next send is flagged as a teleport. */
export function notifyLocalTeleport(): void {
  active?.expectPose(true);
}

/** The local body has been moved, so sends held for a teleport carry on. */
export function notifyTeleportApplied(): void {
  active?.teleportApplied();
}
