import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AUDIO_STORAGE_KEY } from "@church/shared";
import { useAudioStore } from "./audioStore";

describe("audioStore", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    const data = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
    });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("updates at once and saves once, 300 ms after the last change", () => {
    useAudioStore.getState().setMaster(0.3);
    useAudioStore.getState().setMusic(0.1);
    expect(useAudioStore.getState().master).toBe(0.3);
    expect(localStorage.getItem(AUDIO_STORAGE_KEY)).toBeNull();
    vi.advanceTimersByTime(299);
    expect(localStorage.getItem(AUDIO_STORAGE_KEY)).toBeNull();
    vi.advanceTimersByTime(2);
    const saved = JSON.parse(localStorage.getItem(AUDIO_STORAGE_KEY) ?? "{}") as Record<
      string,
      unknown
    >;
    expect(saved).toMatchObject({ v: 1, master: 0.3, music: 0.1 });
  });

  it("clamps and keeps the old value for a non-number", () => {
    useAudioStore.getState().setEffects(7);
    expect(useAudioStore.getState().effects).toBe(1);
    useAudioStore.getState().setEffects(Number.NaN);
    expect(useAudioStore.getState().effects).toBe(1);
  });

  it("stores the mute switch", () => {
    useAudioStore.getState().setMuted(true);
    expect(useAudioStore.getState().muted).toBe(true);
    useAudioStore.getState().setMuted(false);
  });
});
