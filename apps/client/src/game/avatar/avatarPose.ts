import {
  EMOTE_DURATION_SECONDS,
  PLAYER_HEIGHT,
  PLAYER_RADIUS,
  type AnimationName,
  type EmoteName,
} from "@church/shared";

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

/**
 * Placeholder emote poses (grey-box: whole-body transforms of the capsule, plus one small
 * "hand" box). Rough on purpose; the rigged clips come in Phase 5. Angles in radians.
 */
export const EMOTE_POSE = {
  wave: { rollDegrees: 15, hertz: 3, fadeSeconds: 0.2 },
  bow: { pitchDegrees: 35 },
  pray: { pitchDegrees: 10, fadeSeconds: 0.3 },
  kneel: { pitchDegrees: 8, dropRatio: 0.4, fadeSeconds: 0.3 },
} as const;

/**
 * Placeholder seated pose (Spec 23): the body squashed to 55 % of its height around the feet and
 * tilted back a little. The seat is where the feet are, so the avatar sits "in" the pew.
 */
export const SEATED_POSE = { heightRatio: 0.55, tiltBackDegrees: 5 } as const;

const DEGREES = Math.PI / 180;
const TWO_PI = Math.PI * 2;
/** Edge of the hand box, in meters. */
export const HAND_SIZE = PLAYER_RADIUS * 0.45;

/**
 * Transforms of an avatar body: vertical offset (m), forward tilt and sideways roll (radians),
 * and where the hand box sits relative to the body when an emote shows one.
 */
export interface AvatarPose {
  y: number;
  leanX: number;
  rollZ: number;
  /** Vertical scale of the body around its feet (1 standing, less when seated). */
  scaleY: number;
  handShown: boolean;
  handX: number;
  handY: number;
  handZ: number;
}

/** A fresh pose object for a frame loop to reuse. */
export function createAvatarPose(): AvatarPose {
  return { y: 0, leanX: 0, rollZ: 0, scaleY: 1, handShown: false, handX: 0, handY: 0, handZ: 0 };
}

/**
 * The emote an avatar shows, or "" for none. An emote only plays while the avatar stands
 * still: the moment `anim` is not idle the locomotion pose wins, which hides the short gap
 * before the server cancels the emote. Same rule for the local and the remote avatars.
 */
export function activeEmote(animation: AnimationName, emote: EmoteName | ""): EmoteName | "" {
  return animation === "idle" ? emote : "";
}

/** 0 at the start, 1 once `fadeSeconds` have passed, eased. */
function easeIn(elapsedSeconds: number, fadeSeconds: number): number {
  const t = Math.min(1, Math.max(0, elapsedSeconds / fadeSeconds));
  return t * t * (3 - 2 * t);
}

/**
 * Adds an emote to `out` (which already holds the locomotion pose). `elapsedSeconds` counts
 * from when the emote started. Pure; writes into `out`, allocates nothing.
 */
export function applyEmotePose(
  emote: EmoteName,
  elapsedSeconds: number,
  out: AvatarPose,
): AvatarPose {
  const elapsed = Math.max(0, elapsedSeconds);
  switch (emote) {
    case "wave": {
      const style = EMOTE_POSE.wave;
      const duration = EMOTE_DURATION_SECONDS.wave ?? 2.5;
      // Sways in, sways out, then rests (the server ends the emote about now).
      const envelope =
        elapsed >= duration
          ? 0
          : easeIn(elapsed, style.fadeSeconds) * easeIn(duration - elapsed, style.fadeSeconds);
      const phase = Math.sin(TWO_PI * style.hertz * elapsed);
      out.rollZ = style.rollDegrees * DEGREES * phase * envelope;
      out.handShown = envelope > 0.02;
      // Raised to one side of the head, bobbing with the sway.
      out.handX = PLAYER_RADIUS + HAND_SIZE * 0.6;
      out.handY = PLAYER_HEIGHT * 0.3 + 0.06 * phase * envelope;
      out.handZ = 0.05;
      break;
    }
    case "bow": {
      const duration = EMOTE_DURATION_SECONDS.bow ?? 2.5;
      const t = Math.min(1, elapsed / duration);
      // Down and back up: 0 at both ends, 1 in the middle, eased at every point.
      out.leanX += EMOTE_POSE.bow.pitchDegrees * DEGREES * 0.5 * (1 - Math.cos(TWO_PI * t));
      break;
    }
    case "pray": {
      const style = EMOTE_POSE.pray;
      const amount = easeIn(elapsed, style.fadeSeconds);
      out.leanX += style.pitchDegrees * DEGREES * amount;
      out.handShown = true;
      // Hands together in front of the chest.
      out.handX = 0;
      out.handY = PLAYER_HEIGHT * 0.08;
      out.handZ = PLAYER_RADIUS + HAND_SIZE * 0.5;
      break;
    }
    case "kneel": {
      const style = EMOTE_POSE.kneel;
      const amount = easeIn(elapsed, style.fadeSeconds);
      out.y -= PLAYER_HEIGHT * style.dropRatio * amount;
      out.leanX += style.pitchDegrees * DEGREES * amount;
      break;
    }
  }
  return out;
}

/**
 * Writes the seated pose into `out`: no bob, no emote, no hand. The body is squashed around its
 * feet, so the center moves down by half the height that was lost and the feet stay put.
 */
export function applySeatedPose(out: AvatarPose): AvatarPose {
  out.scaleY = SEATED_POSE.heightRatio;
  out.y = -(PLAYER_HEIGHT / 2) * (1 - SEATED_POSE.heightRatio);
  out.leanX = -SEATED_POSE.tiltBackDegrees * DEGREES;
  out.rollZ = 0;
  out.handShown = false;
  out.handX = 0;
  out.handY = 0;
  out.handZ = 0;
  return out;
}

/**
 * The procedural pose of the placeholder avatar for an animation at a point in time, with an
 * emote on top when one is playing and the avatar is idle (`activeEmote`). `seated` (the avatar
 * holds a seat) wins over everything: the seated pose is drawn whatever `animation` says, so the
 * short gap before the server frees the seat of a player who walked off is not hidden.
 * Writes into `out` so a frame loop can reuse one object. Shared by the local and the remote
 * avatars, so every pose looks the same for everyone.
 */
export function computeAvatarPose(
  animation: AnimationName,
  elapsedSeconds: number,
  out: AvatarPose,
  emote: EmoteName | "" = "",
  emoteElapsedSeconds = 0,
  seated = false,
): AvatarPose {
  if (seated) return applySeatedPose(out);
  const motion = MOTION[animation];
  out.y = Math.sin(elapsedSeconds * motion.bobFrequency) * motion.bobAmplitude;
  out.leanX = motion.lean;
  out.rollZ = 0;
  out.scaleY = 1;
  out.handShown = false;
  out.handX = 0;
  out.handY = 0;
  out.handZ = 0;
  const playing = activeEmote(animation, emote);
  if (playing !== "") applyEmotePose(playing, emoteElapsedSeconds, out);
  return out;
}
