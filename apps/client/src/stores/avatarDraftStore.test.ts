import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AVATAR_STORAGE_KEY, DEFAULT_AVATAR } from "@church/shared";
import { useAvatarDraftStore } from "./avatarDraftStore";

describe("avatarDraftStore", () => {
  beforeEach(() => useAvatarDraftStore.getState().reset());

  it("starts from the default avatar", () => {
    const { bodyPreset, outfitColor } = useAvatarDraftStore.getState();
    expect({ bodyPreset, outfitColor }).toEqual(DEFAULT_AVATAR);
  });

  it("sets a known preset and color", () => {
    useAvatarDraftStore.getState().setBodyPreset("child");
    useAvatarDraftStore.getState().setOutfitColor("indigo");
    const { bodyPreset, outfitColor } = useAvatarDraftStore.getState();
    expect({ bodyPreset, outfitColor }).toEqual({ bodyPreset: "child", outfitColor: "indigo" });
  });

  it("ignores ids that are not in the shared lists", () => {
    useAvatarDraftStore.getState().setBodyPreset("robot");
    useAvatarDraftStore.getState().setOutfitColor("#ff0000");
    const { bodyPreset, outfitColor } = useAvatarDraftStore.getState();
    expect({ bodyPreset, outfitColor }).toEqual(DEFAULT_AVATAR);
  });

  it("reset goes back to the default", () => {
    useAvatarDraftStore.getState().setBodyPreset("woman");
    useAvatarDraftStore.getState().setOutfitColor("plum");
    useAvatarDraftStore.getState().reset();
    const { bodyPreset, outfitColor } = useAvatarDraftStore.getState();
    expect({ bodyPreset, outfitColor }).toEqual(DEFAULT_AVATAR);
  });

  describe("with a saved choice", () => {
    afterEach(() => vi.unstubAllGlobals());

    const stub = (value: string) =>
      vi.stubGlobal("localStorage", {
        getItem: (k: string) => (k === AVATAR_STORAGE_KEY ? value : null),
        setItem: () => undefined,
        removeItem: () => undefined,
      });

    it("reset starts from the saved choice", () => {
      stub(JSON.stringify({ v: 1, bodyPreset: "child", outfitColor: "forest" }));
      useAvatarDraftStore.getState().setBodyPreset("woman");
      useAvatarDraftStore.getState().reset();
      const { bodyPreset, outfitColor } = useAvatarDraftStore.getState();
      expect({ bodyPreset, outfitColor }).toEqual({ bodyPreset: "child", outfitColor: "forest" });
    });

    it("reset falls back to the default on garbage", () => {
      stub("not json {");
      useAvatarDraftStore.getState().setBodyPreset("woman");
      useAvatarDraftStore.getState().reset();
      const { bodyPreset, outfitColor } = useAvatarDraftStore.getState();
      expect({ bodyPreset, outfitColor }).toEqual(DEFAULT_AVATAR);
    });

    it("setAvatar replaces both fields", () => {
      useAvatarDraftStore.getState().setAvatar({ bodyPreset: "woman", outfitColor: "plum" });
      const { bodyPreset, outfitColor } = useAvatarDraftStore.getState();
      expect({ bodyPreset, outfitColor }).toEqual({ bodyPreset: "woman", outfitColor: "plum" });
    });
  });
});
