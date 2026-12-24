// @vitest-environment jsdom
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useBlockListStore } from "../../stores/blockListStore";
import { cleanup, findButton, render } from "../testing/render";
import { SafetyTab } from "./SafetyTab";

vi.mock("../../net/blockListSender", () => ({ sendBlockList: vi.fn() }));

const press = (name: string) =>
  act(() => {
    findButton(name).focus();
    findButton(name).click();
  });

describe("SafetyTab focus", () => {
  beforeEach(() => {
    localStorage.clear();
    useBlockListStore.setState({
      entries: [
        { key: "a", name: "Anna", mode: "block", at: 1 },
        { key: "b", name: "Ben", mode: "mute", at: 2 },
      ],
    });
    render(
      <div role="tabpanel" tabIndex={0}>
        <SafetyTab />
      </div>,
    );
  });
  afterEach(cleanup);

  it("moves to a neighbour row, then to the tab panel, as rows are removed", () => {
    press("Unblock Anna");
    expect(document.activeElement).toBe(findButton("Unmute Ben"));
    press("Unmute Ben");
    expect(document.activeElement?.getAttribute("role")).toBe("tabpanel");
  });
});
