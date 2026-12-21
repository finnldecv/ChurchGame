import { PLAYER_ANIMATIONS, type AnimationName, type EmoteName } from "@church/shared";
import { EMOTE_CLIPS, type ClipName } from "./avatarClips";
import { activeEmote } from "./avatarPose";

export interface ClipInput {
  anim: AnimationName;
  emote: EmoteName | "";
  /** The avatar holds a seat. */
  seated: boolean;
}

const LOCOMOTION_CLIPS: ReadonlyMap<string, ClipName> = new Map(
  PLAYER_ANIMATIONS.map((anim) => [anim, anim]),
);
const EMOTE_CLIP_BY_NAME: ReadonlyMap<string, ClipName> = new Map(Object.entries(EMOTE_CLIPS));

/**
 * The clip an avatar plays, from state the game already has (Spec 31). Same rules the procedural
 * pose uses, so the rigged and the fallback avatar agree:
 * seated beats everything; else an emote shows only while `anim` is idle; else the locomotion clip.
 * An unknown emote or animation id (a newer server) falls back to the locomotion clip or `idle`.
 * Pure: the clip is a view of the state, never a source of it.
 */
export function clipFor({ anim, emote, seated }: ClipInput): ClipName {
  if (seated) return "sit";
  const playing = activeEmote(anim, emote);
  if (playing !== "") {
    const clip = EMOTE_CLIP_BY_NAME.get(playing);
    if (clip) return clip;
  }
  return LOCOMOTION_CLIPS.get(anim) ?? "idle";
}
