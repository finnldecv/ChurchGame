import { afterEach, describe, expect, it } from "vitest";
import { interactableById } from "@church/shared";
import { usePrayerWallStore } from "../../stores/prayerWallStore";
import { interactionVerb, isInteractionOffered, runInteraction } from "./interactionActions";
import { registerPrayerWallAction } from "./prayerWallAction";

const wall = interactableById("wall:prayer")!;

describe("prayer wall action", () => {
  afterEach(() => usePrayerWallStore.getState().reset());

  it("offers nothing until registered, then opens the wall", () => {
    expect(isInteractionOffered(wall)).toBe(false);
    const stop = registerPrayerWallAction();
    expect(isInteractionOffered(wall)).toBe(true);
    expect(interactionVerb(wall)).toBe("Open the prayer wall");
    runInteraction(wall.id);
    expect(usePrayerWallStore.getState().open).toBe(true);
    stop();
    expect(isInteractionOffered(wall)).toBe(false);
  });
});
