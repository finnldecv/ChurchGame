import { AUDIO_STORAGE_KEY } from "@church/shared";
import { describe, expect, it, vi } from "vitest";
import {
  DEFAULT_AUDIO_SETTINGS,
  clampVolume,
  finalGain,
  readAudioSettings,
  writeAudioSettings,
} from "./audioSettings";

function storageWith(raw: string | null) {
  return { getItem: () => raw, setItem: vi.fn() };
}

describe("readAudioSettings", () => {
  it("gives the defaults when nothing is stored", () => {
    expect(readAudioSettings(storageWith(null))).toEqual(DEFAULT_AUDIO_SETTINGS);
  });
  it("reads a valid record", () => {
    const raw = JSON.stringify({ v: 1, master: 0.2, music: 0.3, effects: 0.4, muted: true });
    expect(readAudioSettings(storageWith(raw))).toEqual({
      master: 0.2,
      music: 0.3,
      effects: 0.4,
      muted: true,
    });
  });
  it("falls back for each bad field on its own", () => {
    const raw = JSON.stringify({ v: 1, master: "loud", music: 0.1, effects: null, muted: "yes" });
    expect(readAudioSettings(storageWith(raw))).toEqual({
      ...DEFAULT_AUDIO_SETTINGS,
      music: 0.1,
    });
  });
  it("clamps to 0..1", () => {
    const raw = JSON.stringify({ v: 1, master: 5, music: -2, effects: 0.5, muted: false });
    const s = readAudioSettings(storageWith(raw));
    expect(s.master).toBe(1);
    expect(s.music).toBe(0);
  });
  it("gives defaults for garbage JSON, a non-object and a wrong version", () => {
    expect(readAudioSettings(storageWith("{nope"))).toEqual(DEFAULT_AUDIO_SETTINGS);
    expect(readAudioSettings(storageWith("42"))).toEqual(DEFAULT_AUDIO_SETTINGS);
    expect(readAudioSettings(storageWith(JSON.stringify({ v: 2, master: 0 })))).toEqual(
      DEFAULT_AUDIO_SETTINGS,
    );
  });
  it("does not throw when storage throws", () => {
    const storage = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {},
    };
    expect(readAudioSettings(storage)).toEqual(DEFAULT_AUDIO_SETTINGS);
  });
});

describe("writeAudioSettings", () => {
  it("writes under the shared key", () => {
    const storage = storageWith(null);
    writeAudioSettings(DEFAULT_AUDIO_SETTINGS, storage);
    expect(storage.setItem).toHaveBeenCalledWith(
      AUDIO_STORAGE_KEY,
      expect.stringContaining('"v":1'),
    );
  });
  it("warns once and does not throw on a failed write", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const storage = {
      getItem: () => null,
      setItem: () => {
        throw new Error("full");
      },
    };
    expect(() => writeAudioSettings(DEFAULT_AUDIO_SETTINGS, storage)).not.toThrow();
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});

describe("clampVolume", () => {
  it("handles NaN and Infinity as bad input", () => {
    expect(clampVolume(Number.NaN, 0.4)).toBe(0.4);
    expect(clampVolume(Infinity, 0.4)).toBe(0.4);
  });
});

describe("finalGain", () => {
  const s = { master: 0.5, music: 0.5, effects: 1, muted: false };
  it("multiplies master, group and base", () => {
    expect(finalGain(s, "music", 0.8)).toBeCloseTo(0.2);
    expect(finalGain(s, "effects", 1)).toBeCloseTo(0.5);
  });
  it("is 0 when muted", () => {
    expect(finalGain({ ...s, muted: true }, "music", 1)).toBe(0);
  });
});
