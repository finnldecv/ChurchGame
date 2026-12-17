import { beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_AVATAR } from "@church/shared";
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
});
