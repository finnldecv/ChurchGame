// @vitest-environment jsdom
import { act } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { useSettingsStore } from "../../stores/settingsStore";
import { cleanup, findButton, render } from "../testing/render";
import { SettingsModal } from "./SettingsModal";

function radio(value: string): HTMLInputElement {
  const input = document.querySelector<HTMLInputElement>(`input[type="radio"][value="${value}"]`);
  if (!input) throw new Error(`No radio "${value}"`);
  return input;
}

/** Sends Tab to the focused element. True when the dialog's focus loop took it over. */
function pressTab(shiftKey = false): boolean {
  const event = new KeyboardEvent("keydown", {
    key: "Tab",
    shiftKey,
    bubbles: true,
    cancelable: true,
  });
  act(() => void document.activeElement?.dispatchEvent(event));
  return event.defaultPrevented;
}

describe("SettingsModal keyboard loop", () => {
  afterEach(cleanup);

  // The last radio group in the dialog. The browser skips its unchecked radios, so the dialog's
  // focus loop has to see the checked one as the end.
  it.each(["day", "evening"] as const)("Tab wraps both ways with %s lighting", (mood) => {
    act(() => useSettingsStore.getState().setLighting(mood));
    render(<SettingsModal open onOpenChange={() => {}} />);
    const close = findButton("Close");

    act(() => radio(mood).focus());
    expect(pressTab()).toBe(true);
    expect(document.activeElement).toBe(close);

    expect(pressTab(true)).toBe(true);
    expect(document.activeElement).toBe(radio(mood));
  });

  it("has one tab stop per radio group, on the checked radio", () => {
    render(<SettingsModal open onOpenChange={() => {}} />);
    for (const input of document.querySelectorAll<HTMLInputElement>('input[type="radio"]')) {
      expect(input.tabIndex, input.value).toBe(input.checked ? 0 : -1);
    }
  });
});
