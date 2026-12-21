// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { clearRememberedFocus, rememberFocus, restoreFocus } from "./focusReturn";

function add(tag: string, attrs: Record<string, string> = {}): HTMLElement {
  const element = document.createElement(tag);
  element.setAttribute("tabindex", "0");
  for (const [key, value] of Object.entries(attrs)) element.setAttribute(key, value);
  document.body.appendChild(element);
  return element;
}

describe("focusReturn", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
    clearRememberedFocus();
  });
  afterEach(() => {
    document.body.innerHTML = "";
    clearRememberedFocus();
  });

  it("restores the element that had focus", () => {
    const settings = add("button");
    add("button", { "data-focus-fallback": "interact" });
    settings.focus();
    rememberFocus();
    (document.activeElement as HTMLElement).blur();
    expect(restoreFocus()).toBe(settings);
    expect(document.activeElement).toBe(settings);
  });

  it("falls back to the Interact button when the remembered element is gone", () => {
    const prompt = add("button");
    const interact = add("button", { "data-focus-fallback": "interact" });
    add("div", { "data-focus-fallback": "canvas" });
    prompt.focus();
    rememberFocus();
    prompt.remove();
    expect(restoreFocus()).toBe(interact);
  });

  it("with nothing remembered uses the Interact button", () => {
    const interact = add("button", { "data-focus-fallback": "interact" });
    rememberFocus();
    expect(restoreFocus()).toBe(interact);
  });

  it("does not remember the page body", () => {
    const interact = add("button", { "data-focus-fallback": "interact" });
    rememberFocus(document.body);
    expect(restoreFocus()).toBe(interact);
  });

  it("falls back to the canvas container when there is no Interact button", () => {
    const canvas = add("div", { "data-focus-fallback": "canvas" });
    expect(restoreFocus()).toBe(canvas);
  });

  it("prefers the given element over the remembered one", () => {
    const first = add("button");
    const second = add("button");
    first.focus();
    rememberFocus();
    expect(restoreFocus(second)).toBe(second);
  });

  it("returns null when nothing can take focus", () => {
    expect(restoreFocus()).toBeNull();
  });

  it("forgets after one restore", () => {
    const settings = add("button");
    const interact = add("button", { "data-focus-fallback": "interact" });
    settings.focus();
    rememberFocus();
    restoreFocus();
    expect(restoreFocus()).toBe(interact);
  });
});
