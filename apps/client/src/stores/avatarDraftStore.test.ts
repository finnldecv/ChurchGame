import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AVATAR_STORAGE_KEY, DEFAULT_AVATAR } from "@church/shared";
import { useAvatarDraftStore } from "./avatarDraftStore";

describe("avatarDraftStore", () => {
  beforeEach(() => useAvatarDraftStore.getState().reset());

  it("starts from the default avatar", () => {
    const { bodyPreset, outfitColor, outfitStyle } = useAvatarDraftStore.getState();
    expect({ bodyPreset, outfitColor, outfitStyle }).toEqual(DEFAULT_AVATAR);
  });

  it("sets a known preset and color", () => {
    useAvatarDraftStore.getState().setBodyPreset("child");
    useAvatarDraftStore.getState().setOutfitColor("indigo");
    useAvatarDraftStore.getState().setOutfitStyle("outfit-2");
    const { bodyPreset, outfitColor, outfitStyle } = useAvatarDraftStore.getState();
    expect({ bodyPreset, outfitColor, outfitStyle }).toEqual({
      bodyPreset: "child",
      outfitColor: "indigo",
      outfitStyle: "outfit-2",
    });
  });

  it("ignores ids that are not in the shared lists", () => {
    useAvatarDraftStore.getState().setBodyPreset("robot");
    useAvatarDraftStore.getState().setOutfitColor("#ff0000");
    useAvatarDraftStore.getState().setOutfitStyle("x");
    const { bodyPreset, outfitColor, outfitStyle } = useAvatarDraftStore.getState();
    expect({ bodyPreset, outfitColor, outfitStyle }).toEqual(DEFAULT_AVATAR);
  });

  it("reset goes back to the default", () => {
    useAvatarDraftStore.getState().setBodyPreset("woman");
    useAvatarDraftStore.getState().setOutfitColor("plum");
    useAvatarDraftStore.getState().setOutfitStyle("outfit-3");
    useAvatarDraftStore.getState().reset();
    const { bodyPreset, outfitColor, outfitStyle } = useAvatarDraftStore.getState();
    expect({ bodyPreset, outfitColor, outfitStyle }).toEqual(DEFAULT_AVATAR);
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
      stub(
        JSON.stringify({
          v: 1,
          bodyPreset: "child",
          outfitColor: "forest",
          outfitStyle: "outfit-3",
        }),
      );
      useAvatarDraftStore.getState().setBodyPreset("woman");
      useAvatarDraftStore.getState().reset();
      const { bodyPreset, outfitColor, outfitStyle } = useAvatarDraftStore.getState();
      expect({ bodyPreset, outfitColor, outfitStyle }).toEqual({
        bodyPreset: "child",
        outfitColor: "forest",
        outfitStyle: "outfit-3",
      });
    });

    it("reset falls back to the default on garbage", () => {
      stub("not json {");
      useAvatarDraftStore.getState().setBodyPreset("woman");
      useAvatarDraftStore.getState().reset();
      const { bodyPreset, outfitColor, outfitStyle } = useAvatarDraftStore.getState();
      expect({ bodyPreset, outfitColor, outfitStyle }).toEqual(DEFAULT_AVATAR);
    });

    it("setAvatar replaces all fields", () => {
      useAvatarDraftStore
        .getState()
        .setAvatar({ bodyPreset: "woman", outfitColor: "plum", outfitStyle: "outfit-2" });
      const { bodyPreset, outfitColor, outfitStyle } = useAvatarDraftStore.getState();
      expect({ bodyPreset, outfitColor, outfitStyle }).toEqual({
        bodyPreset: "woman",
        outfitColor: "plum",
        outfitStyle: "outfit-2",
      });
    });
  });
});
