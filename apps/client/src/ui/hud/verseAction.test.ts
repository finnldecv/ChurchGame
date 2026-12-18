import { afterEach, describe, expect, it, vi } from "vitest";
import { interactableById } from "@church/shared";
import { useVerseStore } from "../../stores/verseStore";
import { interactionVerb, isInteractionOffered, runInteraction } from "./interactionActions";
import { registerVerseAction } from "./verseAction";

const board = interactableById("board:welcome")!;

describe("welcome board action", () => {
  afterEach(() => {
    useVerseStore.getState().reset();
    vi.unstubAllGlobals();
  });

  it("offers nothing until registered, then opens the card and asks for the verse", () => {
    const fetchMock = vi.fn(() => new Promise<Response>(() => {}));
    vi.stubGlobal("fetch", fetchMock);
    expect(isInteractionOffered(board)).toBe(false);
    const stop = registerVerseAction();
    expect(isInteractionOffered(board)).toBe(true);
    expect(interactionVerb(board)).toBe("Read the verse");
    runInteraction(board.id);
    expect(useVerseStore.getState().open).toBe(true);
    expect(useVerseStore.getState().status).toBe("loading");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    stop();
    expect(isInteractionOffered(board)).toBe(false);
  });
});
