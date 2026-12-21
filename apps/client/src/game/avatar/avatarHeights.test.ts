import { BODY_PRESETS, PLAYER_HEIGHT } from "@church/shared";
import { describe, expect, it } from "vitest";
import { NAME_TAG_HEAD_MARGIN } from "../../settings/remoteSettings";
import { headHeightFor, tagAnchorHeightFor } from "./avatarHeights";

describe("headHeightFor", () => {
  it("scales the model height by the preset", () => {
    for (const preset of BODY_PRESETS) {
      expect(headHeightFor(preset.id)).toBeCloseTo(PLAYER_HEIGHT * preset.heightScale);
    }
  });
  it("puts a child's head lower than a man's", () => {
    expect(headHeightFor("child")).toBeLessThan(headHeightFor("woman"));
    expect(headHeightFor("woman")).toBeLessThan(headHeightFor("man"));
  });
  it("reads an unknown preset as the default look", () => {
    expect(headHeightFor("giant")).toBeCloseTo(headHeightFor("man"));
  });
});

describe("tagAnchorHeightFor", () => {
  it("is the head plus the margin", () => {
    expect(tagAnchorHeightFor("child")).toBeCloseTo(headHeightFor("child") + NAME_TAG_HEAD_MARGIN);
  });
});
