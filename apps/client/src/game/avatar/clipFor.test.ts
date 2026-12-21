import { EMOTES, PLAYER_ANIMATIONS, type AnimationName, type EmoteName } from "@church/shared";
import { describe, expect, it } from "vitest";
import { CLIP_NAMES, EMOTE_CLIPS } from "./avatarClips";
import { clipFor } from "./clipFor";

const EMOTE_OPTIONS: (EmoteName | "")[] = ["", ...EMOTES];

describe("clipFor", () => {
  it("plays the locomotion clip with no emote and no seat", () => {
    for (const anim of PLAYER_ANIMATIONS) {
      expect(clipFor({ anim, emote: "", seated: false })).toBe(anim);
    }
  });

  it("plays the emote clip while idle", () => {
    for (const emote of EMOTES) {
      expect(clipFor({ anim: "idle", emote, seated: false })).toBe(EMOTE_CLIPS[emote]);
    }
  });

  it("shows the locomotion clip when an emote runs while walking or running", () => {
    for (const anim of ["walk", "run"] as const) {
      for (const emote of EMOTES) {
        expect(clipFor({ anim, emote, seated: false })).toBe(anim);
      }
    }
  });

  it("seated beats every emote and every animation", () => {
    for (const anim of PLAYER_ANIMATIONS) {
      for (const emote of EMOTE_OPTIONS) {
        expect(clipFor({ anim, emote, seated: true })).toBe("sit");
      }
    }
  });

  it("falls back to the locomotion clip for an unknown emote id", () => {
    const emote = "dance" as unknown as EmoteName;
    expect(clipFor({ anim: "idle", emote, seated: false })).toBe("idle");
    expect(clipFor({ anim: "walk", emote, seated: false })).toBe("walk");
  });

  it("falls back to idle for an unknown animation id", () => {
    const anim = "swim" as unknown as AnimationName;
    expect(clipFor({ anim, emote: "", seated: false })).toBe("idle");
  });

  it("only ever returns a clip of the contract", () => {
    for (const anim of PLAYER_ANIMATIONS) {
      for (const emote of EMOTE_OPTIONS) {
        for (const seated of [false, true]) {
          expect(CLIP_NAMES).toContain(clipFor({ anim, emote, seated }));
        }
      }
    }
  });

  it("every emote of shared has a clip", () => {
    for (const emote of EMOTES) expect(CLIP_NAMES).toContain(EMOTE_CLIPS[emote]);
  });
});
