import type { AudioGroup } from "../../settings/audioSettings";
import type { AudioEngine } from "./audioEngine";

/** The engine of the mounted `AudioDirector`, so the settings UI can play a sample. */
let active: AudioEngine | null = null;

export function setActiveEngine(engine: AudioEngine | null): void {
  active = engine;
}

/** One short sound of a group. Does nothing when no engine is running (before a join). */
export function playAudioSample(group: AudioGroup): void {
  active?.playSample(group);
}
