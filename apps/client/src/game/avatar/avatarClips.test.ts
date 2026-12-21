import { EMOTE_DURATION_SECONDS } from "@church/shared";
import { describe, expect, it } from "vitest";
import {
  CLIP_NAMES,
  DEFAULT_FADE_SECONDS,
  WALK_RUN_FADE_SECONDS,
  fadeSeconds,
  isOneShot,
  startTimeFor,
  timeScaleFor,
} from "./avatarClips";

describe("clip names", () => {
  it("are the eight of the contract", () => {
    expect([...CLIP_NAMES]).toEqual(["idle", "walk", "run", "sit", "kneel", "pray", "wave", "bow"]);
  });
});

describe("isOneShot", () => {
  it("is true for wave and bow only", () => {
    expect(CLIP_NAMES.filter(isOneShot)).toEqual(["wave", "bow"]);
  });
});

describe("fadeSeconds", () => {
  it("does not fade the first clip", () => {
    expect(fadeSeconds(null, "idle")).toBe(0);
  });
  it("fades 0.1 s between walk and run, both ways", () => {
    expect(fadeSeconds("walk", "run")).toBe(WALK_RUN_FADE_SECONDS);
    expect(fadeSeconds("run", "walk")).toBe(WALK_RUN_FADE_SECONDS);
    expect(WALK_RUN_FADE_SECONDS).toBe(0.1);
  });
  it("fades 0.2 s between any other pair", () => {
    expect(fadeSeconds("idle", "walk")).toBe(DEFAULT_FADE_SECONDS);
    expect(fadeSeconds("walk", "sit")).toBe(DEFAULT_FADE_SECONDS);
    expect(fadeSeconds("wave", "idle")).toBe(DEFAULT_FADE_SECONDS);
    expect(DEFAULT_FADE_SECONDS).toBe(0.2);
  });
});

describe("timeScaleFor", () => {
  it("scales a timed emote so it ends when the server ends it", () => {
    const duration = EMOTE_DURATION_SECONDS.wave!;
    expect(timeScaleFor("wave", 1.25)).toBeCloseTo(1.25 / duration);
    // Played at that speed the 1.25 s clip lasts exactly the emote duration.
    expect(1.25 / timeScaleFor("wave", 1.25)).toBeCloseTo(duration);
    expect(5 / timeScaleFor("bow", 5)).toBeCloseTo(EMOTE_DURATION_SECONDS.bow!);
  });
  it("plays looping clips at their tuned speed", () => {
    expect(timeScaleFor("walk", 1)).toBe(1);
    expect(timeScaleFor("pray", 4)).toBe(1);
  });
  it("does not divide by an empty clip", () => {
    expect(timeScaleFor("wave", 0)).toBe(1);
  });
});

describe("startTimeFor", () => {
  it("starts a fresh emote at frame 0", () => {
    expect(startTimeFor("wave", 2, 0)).toBe(0);
  });
  it("starts a late joiner part-way through, in clip time", () => {
    // 1.25 s into a 2.5 s emote: half of the clip, however long the clip is.
    expect(startTimeFor("wave", 2, 1.25)).toBeCloseTo(1);
    expect(startTimeFor("bow", 4, 1.25)).toBeCloseTo(2);
  });
  it("holds the last frame once the emote time is up", () => {
    expect(startTimeFor("wave", 2, 10)).toBe(2);
  });
  it("starts looping clips at 0", () => {
    expect(startTimeFor("pray", 3, 5)).toBe(0);
    expect(startTimeFor("walk", 1, 5)).toBe(0);
  });
  it("ignores a negative elapsed time", () => {
    expect(startTimeFor("wave", 2, -3)).toBe(0);
  });
});
