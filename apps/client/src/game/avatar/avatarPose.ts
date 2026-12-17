import type { AnimationName } from "@church/shared";

interface MotionStyle {
  bobFrequency: number; // radians per second
  bobAmplitude: number; // meters
  lean: number; // radians, forward tilt
}

export const MOTION: Record<AnimationName, MotionStyle> = {
  idle: { bobFrequency: 2, bobAmplitude: 0.01, lean: 0 },
  walk: { bobFrequency: 9, bobAmplitude: 0.03, lean: 0.08 },
  run: { bobFrequency: 14, bobAmplitude: 0.06, lean: 0.2 },
};

/** Vertical offset (m) and forward tilt (radians) of an avatar body. */
export interface AvatarPose {
  y: number;
  leanX: number;
}

/**
 * The procedural pose of the placeholder avatar for an animation at a point in time.
 * Writes into `out` so a frame loop can reuse one object. Shared by the local and the
 * remote avatars, so "walk" and "run" look the same for everyone.
 */
export function computeAvatarPose(
  animation: AnimationName,
  elapsedSeconds: number,
  out: AvatarPose,
): AvatarPose {
  const motion = MOTION[animation];
  out.y = Math.sin(elapsedSeconds * motion.bobFrequency) * motion.bobAmplitude;
  out.leanX = motion.lean;
  return out;
}
