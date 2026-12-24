// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "../testing/render";
import { Tabs } from "./Tabs";

describe("Tabs", () => {
  afterEach(cleanup);

  // jsdom draws nothing, so this checks the focus classes the other controls use.
  it("shows the focus ring on the tab panel, which is a tab stop", () => {
    render(<Tabs items={[{ id: "one", label: "One", content: <p>First</p> }]} />);
    const panel = document.querySelector<HTMLElement>('[role="tabpanel"]');
    expect(panel?.tabIndex).toBe(0);
    expect(panel?.classList).toContain("focus-visible:outline-2");
    expect(panel?.classList).toContain("focus-visible:outline-border-focus");
    expect(panel?.classList).not.toContain("outline-none");
  });
});
