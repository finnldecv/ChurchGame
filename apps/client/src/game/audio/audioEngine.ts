import { Howl, Howler } from "howler";
import type { AudioGroup, AudioSettings } from "../../settings/audioSettings";
import { finalGain } from "../../settings/audioSettings";
import {
  CUES,
  FOOTSTEP_PITCH_SPREAD,
  GROUP_SAMPLE,
  MUSIC_FADE_MS,
  MUSIC_SAMPLE_MS,
  type Cue,
  type CueId,
} from "./audioManifest";
import { canStartFootstep } from "./footstepSchedule";
import type { Surface } from "./synth";
import { encodeWav, generateCrackle, generateFootstep, generatePad } from "./synth";

/** The Howler wrapper. Not tied to React. It never throws: a failure is one `console.warn`. */
export interface AudioEngine {
  /** Builds the effect sounds. Call after a successful join (a user gesture unlocks Howler). */
  start(): void;
  /** Applies new volume settings to everything that is sounding. */
  setSettings(settings: AudioSettings): void;
  /** Cross-fades to this music cue. `null` fades the music out. A cue already playing is kept. */
  playMusic(cueId: CueId | null): void;
  /** Plays one footstep. False when it was dropped (voice cap or not ready). */
  playFootstep(surface: Surface): boolean;
  /** Sets the crackle level, 0 to 1 (0 pauses the loop). The cue's gain and volumes are applied here. */
  setCrackleLevel(level: number): void;
  /** One short sound of a group, so a slider's level can be heard. */
  playSample(group: AudioGroup): void;
  /** Stops all sounds, keeps the engine usable. */
  stopAll(): void;
  /** Stops everything, unloads, revokes blob URLs and removes listeners. */
  dispose(): void;
}

interface Loaded {
  cue: Cue;
  howl: Howl;
  failed: boolean;
}

function buildBlobUrl(cue: Cue): string | null {
  const source = cue.source;
  if (source.type === "file") return source.url;
  let samples: Float32Array;
  if (source.kind === "pad") samples = generatePad(source.pad);
  else if (source.kind === "footstep") samples = generateFootstep(source.surface, source.variant);
  else samples = generateCrackle();
  return URL.createObjectURL(new Blob([encodeWav(samples) as BlobPart], { type: "audio/wav" }));
}

export function createAudioEngine(initial: AudioSettings): AudioEngine {
  let settings = initial;
  let started = false;
  let disposed = false;
  const loaded = new Map<CueId, Loaded>();
  const blobUrls: string[] = [];
  const warned = new Set<string>();

  let currentMusic: CueId | null = null;
  const fadingOut = new Set<Howl>();
  let footstepVoices = 0;
  let crackleLevel = 0;
  let crackleOn = false;
  let sampleTimer: ReturnType<typeof setTimeout> | undefined;

  const onVisibility = () => {
    // Howler's own mute is kept apart from the player's "Mute all" (that one is gain 0).
    Howler.mute(document.hidden);
  };

  function warnOnce(id: string, message: string): void {
    if (warned.has(id)) return;
    warned.add(id);
    console.warn(message);
  }

  function load(id: CueId): Loaded | null {
    const existing = loaded.get(id);
    if (existing) return existing.failed ? null : existing;
    const cue: Cue = CUES[id];
    try {
      const url = buildBlobUrl(cue);
      if (url === null) return null;
      if (cue.source.type === "synth") blobUrls.push(url);
      const entry: Loaded = {
        cue,
        failed: false,
        howl: new Howl({
          src: [url],
          format: [
            cue.source.type === "synth" ? "wav" : (cue.source.url.split(".").pop() ?? "wav"),
          ],
          loop: cue.loop,
          volume: 0,
          preload: true,
          onloaderror: () => {
            entry.failed = true;
            warnOnce(id, `Audio cue "${id}" could not be loaded`);
          },
          onplayerror: () => warnOnce(`${id}:play`, `Audio cue "${id}" could not play`),
        }),
      };
      loaded.set(id, entry);
      return entry;
    } catch {
      warnOnce(id, `Audio cue "${id}" could not be prepared`);
      return null;
    }
  }

  function gainOf(id: CueId): number {
    const cue: Cue = CUES[id];
    return finalGain(settings, cue.group, cue.baseGain);
  }

  function safe(action: () => void): void {
    if (disposed) return;
    try {
      action();
    } catch {
      warnOnce("engine", "The audio engine hit an error and skipped a sound");
    }
  }

  function fadeOutAndStop(howl: Howl): void {
    fadingOut.add(howl);
    howl.fade(howl.volume(), 0, MUSIC_FADE_MS);
    howl.once("fade", () => {
      // Skipped when the area was entered again before the fade ended (the howl is playing anew).
      if (!fadingOut.has(howl)) return;
      howl.stop();
      fadingOut.delete(howl);
    });
  }

  function applyCrackle(): void {
    const entry = loaded.get("candle:crackle");
    if (!entry || entry.failed) return;
    if (crackleLevel <= 0 || !started) {
      if (crackleOn) {
        entry.howl.pause();
        crackleOn = false;
      }
      return;
    }
    entry.howl.volume(gainOf("candle:crackle") * crackleLevel);
    if (!crackleOn) {
      entry.howl.play();
      crackleOn = true;
    }
  }

  return {
    start() {
      safe(() => {
        if (started) return;
        started = true;
        document.addEventListener("visibilitychange", onVisibility);
        onVisibility();
        // Effects are small, so they are built up front. Music is loaded per area on first entry.
        for (const id of Object.keys(CUES) as CueId[]) {
          if (CUES[id].group === "effects") load(id);
        }
      });
    },

    setSettings(next) {
      safe(() => {
        settings = next;
        if (currentMusic) {
          const entry = loaded.get(currentMusic);
          if (entry && !entry.failed) entry.howl.volume(gainOf(currentMusic));
        }
        applyCrackle();
      });
    },

    playMusic(cueId) {
      safe(() => {
        if (!started || cueId === currentMusic) return;
        const previous = currentMusic ? loaded.get(currentMusic) : undefined;
        if (previous && !previous.failed) fadeOutAndStop(previous.howl);
        currentMusic = cueId;
        if (cueId === null) return;
        const entry = load(cueId);
        if (!entry) return;
        fadingOut.delete(entry.howl);
        entry.howl.stop();
        entry.howl.volume(0);
        entry.howl.play();
        entry.howl.fade(0, gainOf(cueId), MUSIC_FADE_MS);
      });
    },

    playFootstep(surface) {
      let played = false;
      safe(() => {
        if (!started || !canStartFootstep(footstepVoices)) return;
        const variant = Math.random() < 0.5 ? 0 : 1;
        const id = `step:${surface}:${variant}` as CueId;
        const entry = load(id);
        if (!entry) return;
        const gain = gainOf(id);
        if (gain <= 0) return;
        const voice = entry.howl.play();
        entry.howl.volume(gain, voice);
        entry.howl.rate(1 + (Math.random() * 2 - 1) * FOOTSTEP_PITCH_SPREAD, voice);
        footstepVoices++;
        let counted = true;
        const release = () => {
          if (!counted) return;
          counted = false;
          footstepVoices = Math.max(0, footstepVoices - 1);
        };
        entry.howl.once("end", release, voice);
        entry.howl.once("stop", release, voice);
        played = true;
      });
      return played;
    },

    setCrackleLevel(level) {
      safe(() => {
        if (!started) return;
        crackleLevel = Math.min(1, Math.max(0, level));
        if (crackleLevel > 0) load("candle:crackle");
        applyCrackle();
      });
    },

    playSample(group) {
      safe(() => {
        if (!started) return;
        const id = GROUP_SAMPLE[group];
        const gain = gainOf(id);
        if (gain <= 0) return;
        const entry = load(id);
        if (!entry) return;
        if (group === "effects") {
          const voice = entry.howl.play();
          entry.howl.volume(gain, voice);
          return;
        }
        // A music sample must not fight the real music: it plays only when no music is on.
        if (currentMusic) return;
        entry.howl.stop();
        entry.howl.volume(gain);
        entry.howl.play();
        if (sampleTimer !== undefined) clearTimeout(sampleTimer);
        sampleTimer = setTimeout(() => {
          sampleTimer = undefined;
          if (!currentMusic || currentMusic !== id) entry.howl.stop();
        }, MUSIC_SAMPLE_MS);
      });
    },

    stopAll() {
      safe(() => {
        if (sampleTimer !== undefined) clearTimeout(sampleTimer);
        sampleTimer = undefined;
        for (const entry of loaded.values()) entry.howl.stop();
        fadingOut.clear();
        currentMusic = null;
        crackleOn = false;
        crackleLevel = 0;
        footstepVoices = 0;
      });
    },

    dispose() {
      if (disposed) return;
      try {
        if (sampleTimer !== undefined) clearTimeout(sampleTimer);
        document.removeEventListener("visibilitychange", onVisibility);
        for (const entry of loaded.values()) {
          entry.howl.stop();
          entry.howl.unload();
        }
        loaded.clear();
        for (const url of blobUrls) URL.revokeObjectURL(url);
        blobUrls.length = 0;
        if (started) Howler.mute(false);
      } catch {
        // Nothing to do: the page is going away or the context is already closed.
      }
      disposed = true;
    },
  };
}
