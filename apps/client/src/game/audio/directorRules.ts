import type { AnimationName, AreaId } from "@church/shared";
import { AREA_MUSIC, type CueId } from "./audioManifest";
import type { Gait } from "./footstepSchedule";

/** The music cue of an area, or null before the player has been in any. */
export function areaMusicCue(area: AreaId | null): CueId | null {
  return area === null ? null : AREA_MUSIC[area];
}

/** Footsteps only while walking or running, and never seated or emoting. */
export function footstepGait(animation: AnimationName, seated: boolean, emoting: boolean): Gait {
  if (seated || emoting) return "idle";
  return animation === "walk" || animation === "run" ? animation : "idle";
}
