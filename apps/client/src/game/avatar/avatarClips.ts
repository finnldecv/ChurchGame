import { EMOTE_DURATION_SECONDS, type EmoteName } from "@church/shared";

// The avatar's animation contract (Spec 31). Clip names are a client-only art contract between
// the model and the game: the server never sees them (invariant 4). Emote names stay in `shared`.

export const CLIP_NAMES = ["idle", "walk", "run", "sit", "kneel", "pray", "wave", "bow"] as const;
export type ClipName = (typeof CLIP_NAMES)[number];

/** The clip each emote plays. Every emote in `shared/emotes.ts` has one. */
export const EMOTE_CLIPS: Readonly<Record<EmoteName, ClipName>> = {
  wave: "wave",
  bow: "bow",
  pray: "pray",
  kneel: "kneel",
};

/** Clips that play once and hold their last frame (the server ends the emote). The rest loop. */
const ONE_SHOT: ReadonlySet<ClipName> = new Set<ClipName>(["wave", "bow"]);

export function isOneShot(clip: ClipName): boolean {
  return ONE_SHOT.has(clip);
}

/** Cross-fade between two clips, in seconds. */
export const DEFAULT_FADE_SECONDS = 0.2;
/** Walk and run are the same stride at two speeds, so they blend faster. */
export const WALK_RUN_FADE_SECONDS = 0.1;

/**
 * Playback speed of the looping clips. 1 means as authored. Tune these (not the game speeds)
 * when feet slide at walk speed 3 m/s and run speed 6 m/s with the real clips.
 */
export const LOOP_TIME_SCALE: Readonly<Record<ClipName, number>> = {
  idle: 1,
  walk: 1,
  run: 1,
  sit: 1,
  kneel: 1,
  pray: 1,
  wave: 1,
  bow: 1,
};

function isLocomotion(clip: ClipName | null): boolean {
  return clip === "walk" || clip === "run";
}

/** The fade into `to`. No fade (0) for the first clip an avatar plays. */
export function fadeSeconds(from: ClipName | null, to: ClipName): number {
  if (from === null) return 0;
  return isLocomotion(from) && isLocomotion(to) ? WALK_RUN_FADE_SECONDS : DEFAULT_FADE_SECONDS;
}

/**
 * The speed to play `clip` at. A timed emote is scaled so the clip ends exactly when the server
 * ends the emote (`EMOTE_DURATION_SECONDS`); every other clip plays at its tuned speed.
 * `clipDuration` is the clip's own length in seconds.
 */
export function timeScaleFor(clip: ClipName, clipDuration: number): number {
  if (isOneShot(clip)) {
    const target = EMOTE_DURATION_SECONDS[clip as EmoteName];
    if (target !== undefined && target > 0 && clipDuration > 0) return clipDuration / target;
    return 1;
  }
  return LOOP_TIME_SCALE[clip];
}

/**
 * Where in the clip (seconds of clip time) playback starts when the emote began
 * `elapsedSeconds` ago. A late joiner sees an emote already running at the right point instead
 * of at frame 0. Looping clips start at 0; one-shot clips stop at their last frame.
 */
export function startTimeFor(clip: ClipName, clipDuration: number, elapsedSeconds: number): number {
  if (!isOneShot(clip) || clipDuration <= 0) return 0;
  const elapsed = Math.max(0, elapsedSeconds);
  return Math.min(clipDuration, elapsed * timeScaleFor(clip, clipDuration));
}
