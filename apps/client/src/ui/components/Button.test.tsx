// @vitest-environment jsdom
import { act } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, findButton, render } from "../testing/render";
import { Button } from "./Button";

// jsdom keeps focus on a disabled button; a real browser drops it to the page body. So the test
// checks the cause: the focused button must not get the `disabled` attribute.
describe("Button disabled while focused", () => {
  afterEach(cleanup);

  it("stays focusable, is announced as disabled and does nothing", () => {
    const onClick = vi.fn();
    const onSubmit = vi.fn((event: { preventDefault: () => void }) => event.preventDefault());
    const form = (disabled: boolean) => (
      <form onSubmit={onSubmit}>
        <Button type="submit" disabled={disabled} onClick={onClick}>
          Send
        </Button>
      </form>
    );
    render(form(false));
    act(() => findButton("Send").focus());
    render(form(true));

    const button = findButton("Send");
    expect(button.disabled).toBe(false);
    expect(button.getAttribute("aria-disabled")).toBe("true");
    expect(document.activeElement).toBe(button);
    act(() => button.click());
    expect(onClick).not.toHaveBeenCalled();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("keeps the held focus across a window or tab switch", () => {
    render(<Button>Send</Button>);
    act(() => findButton("Send").focus());
    render(<Button disabled>Send</Button>);
    // What a window switch does: a blur event while the button stays the active element.
    act(() => {
      findButton("Send").dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
    });
    expect(findButton("Send").disabled).toBe(false);
    expect(document.activeElement).toBe(findButton("Send"));
  });

  it("is plainly disabled once focus leaves, or when it never had focus", () => {
    render(<Button disabled>Send</Button>);
    expect(findButton("Send").disabled).toBe(true);
    cleanup();

    render(<Button>Send</Button>);
    act(() => findButton("Send").focus());
    render(<Button disabled>Send</Button>);
    act(() => findButton("Send").blur());
    expect(findButton("Send").disabled).toBe(true);
    expect(findButton("Send").hasAttribute("aria-disabled")).toBe(false);
  });
});
