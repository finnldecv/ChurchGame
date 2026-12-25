// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AVATAR_ASSET_NAME } from "../../game/assets/assetNames";
import { resetAssetStore, useAssetStore } from "../../stores/assetStore";
import { cleanup, render } from "../testing/render";
import { AvatarPreview } from "./AvatarPreview";

// jsdom has no WebGL: the canvas and what it draws are left out.
vi.mock("@react-three/fiber", async (original) => ({
  ...(await original()),
  Canvas: () => null,
}));

describe("AvatarPreview", () => {
  beforeEach(() => {
    resetAssetStore();
    vi.stubGlobal("matchMedia", () => ({
      matches: false,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("lets the avatar model load before the player has joined", () => {
    render(<AvatarPreview />);
    expect(useAssetStore.getState().released[AVATAR_ASSET_NAME]).toBe(true);
  });
});
