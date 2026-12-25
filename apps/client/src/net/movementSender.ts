import { MOVE_SEND_HZ, isInsideWorld, type AnimationName, type MoveMessage } from "@church/shared";

/** A position change smaller than this (m, after rounding) is not worth sending. */
export const POSITION_EPSILON = 0.015;
/** Same for the facing angle, in radians (about 1 degree). */
export const ROTATION_EPSILON = 0.02;
/** Longest wait for `teleportApplied`, so a missed call cannot mute the player. */
export const ARRIVAL_TIMEOUT_SECONDS = 2;

/** The local player's pose. `y` is the feet height, as on the server. Reused every frame. */
export interface LocalPose {
  x: number;
  y: number;
  z: number;
  rotY: number;
  anim: AnimationName;
}

export interface MovementSender {
  /** Call every frame. Sends at most once per `1 / MOVE_SEND_HZ`, and only if the pose changed. */
  tick(delta: number, pose: LocalPose): void;
  /**
   * The body is about to be teleported. Sends stop until `teleportApplied`, so a pose from before
   * the teleport is never sent, however short the jump. `flagged` marks the first send after it as
   * a teleport, which the server then does not read as speeding (respawn and spawn).
   */
  expectPose(flagged: boolean): void;
  /** The body has been moved: the next poses are from the new place. */
  teleportApplied(): void;
  /** Stop sending, e.g. while the connection is down. `expectPose` starts it again. */
  pause(): void;
  /** Start sending again after a `pause` that no teleport will end (a refused `sit`). */
  resume(): void;
}

interface Options {
  send: (message: MoveMessage) => void;
  hz?: number;
}

const round2 = (value: number) => Math.round(value * 100) / 100;

export function createMovementSender({ send, hz = MOVE_SEND_HZ }: Options): MovementSender {
  const interval = 1 / hz;
  let accumulator = 0;
  // The last pose sent (rounded). Plain fields, so nothing is allocated per tick.
  let hasSent = false;
  let sentX = 0;
  let sentY = 0;
  let sentZ = 0;
  let sentRotY = 0;
  let sentAnim: AnimationName = "idle";
  // Pending teleport.
  let expecting = false;
  let flagNext = false;
  let waited = 0;
  let paused = false;

  return {
    pause() {
      paused = true;
    },

    resume() {
      paused = false;
    },

    expectPose(flagged) {
      paused = false;
      expecting = true;
      flagNext = flagged;
      waited = 0;
    },

    teleportApplied() {
      if (!expecting) return;
      expecting = false;
      // The first pose at the new place is sent even if it equals the last one sent.
      hasSent = false;
    },

    tick(delta, pose) {
      accumulator += delta;
      waited += delta;
      if (accumulator < interval) return;
      // Keep the remainder so the rate holds; a long pause (hidden tab) cannot queue sends.
      accumulator %= interval;

      if (paused) return;
      if (!isInsideWorld(pose.x, pose.y, pose.z)) return;

      if (expecting) {
        if (waited < ARRIVAL_TIMEOUT_SECONDS) return;
        expecting = false;
        hasSent = false;
      }

      const x = round2(pose.x);
      const y = round2(pose.y);
      const z = round2(pose.z);
      const rotY = round2(pose.rotY);
      const changed =
        !hasSent ||
        Math.abs(x - sentX) > POSITION_EPSILON ||
        Math.abs(y - sentY) > POSITION_EPSILON ||
        Math.abs(z - sentZ) > POSITION_EPSILON ||
        Math.abs(rotY - sentRotY) > ROTATION_EPSILON ||
        pose.anim !== sentAnim;
      if (!changed) return;

      hasSent = true;
      sentX = x;
      sentY = y;
      sentZ = z;
      sentRotY = rotY;
      sentAnim = pose.anim;
      // One small object per send (at most 12 a second), not per frame.
      const message: MoveMessage = { x, y, z, rotY, anim: pose.anim };
      if (flagNext) {
        message.teleport = true;
        flagNext = false;
      }
      send(message);
    },
  };
}
