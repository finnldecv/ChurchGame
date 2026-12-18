export const WALK_STEP_MS = 520;
export const RUN_STEP_MS = 340;
/** Most footstep voices sounding at once. Voices beyond the cap are dropped. */
export const MAX_FOOTSTEP_VOICES = 4;

export type Gait = "walk" | "run" | "idle";

export interface StepState {
  /** When the last step played (ms), or null when none since the player stopped. */
  lastStepAt: number | null;
}

export interface StepDecision {
  play: boolean;
  next: StepState;
}

/**
 * Decides whether a footstep is due. The first step plays at once. A long gap (a stalled frame)
 * plays one step, never a burst, because the next one is measured from `now`.
 */
export function nextStep(state: StepState, gait: Gait, now: number): StepDecision {
  if (gait === "idle") return { play: false, next: { lastStepAt: null } };
  const interval = gait === "run" ? RUN_STEP_MS : WALK_STEP_MS;
  if (state.lastStepAt === null || now - state.lastStepAt >= interval) {
    return { play: true, next: { lastStepAt: now } };
  }
  return { play: false, next: state };
}

/** True when another footstep voice may start. */
export function canStartFootstep(activeVoices: number): boolean {
  return activeVoices < MAX_FOOTSTEP_VOICES;
}
