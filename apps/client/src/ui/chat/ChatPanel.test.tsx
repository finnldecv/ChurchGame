// @vitest-environment jsdom
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useChatStore } from "../../stores/chatStore";
import { cleanup, findButton, render } from "../testing/render";
import { ChatPanel } from "./ChatPanel";

describe("ChatPanel collapse focus", () => {
  beforeEach(() => act(() => useChatStore.getState().setPanelOpen(true)));
  afterEach(cleanup);

  it("moves focus to the Open chat button when collapsed from the keyboard", () => {
    render(<ChatPanel />);
    const collapse = findButton("Collapse chat");
    act(() => collapse.focus());
    // A click made by Enter or Space has detail 0.
    act(() => collapse.click());
    expect(document.activeElement).toBe(findButton("Open chat"));
  });

  it("leaves focus alone when collapsed with the mouse, so Space still jumps", () => {
    render(<ChatPanel />);
    act(() => {
      findButton("Collapse chat").dispatchEvent(
        new MouseEvent("click", { bubbles: true, detail: 1 }),
      );
    });
    expect(document.activeElement).toBe(document.body);
  });
});
