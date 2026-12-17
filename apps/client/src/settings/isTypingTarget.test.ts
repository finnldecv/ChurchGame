import { describe, expect, it } from "vitest";
import { isTypingTarget } from "./isTypingTarget";

const el = (tagName: string, attrs: Record<string, string> = {}, isContentEditable = false) => ({
  tagName,
  isContentEditable,
  getAttribute: (name: string) => attrs[name] ?? null,
});

describe("isTypingTarget", () => {
  it("is true for text fields", () => {
    expect(isTypingTarget(el("INPUT"))).toBe(true);
    expect(isTypingTarget(el("INPUT", { type: "text" }))).toBe(true);
    expect(isTypingTarget(el("input", { type: "search" }))).toBe(true);
    expect(isTypingTarget(el("TEXTAREA"))).toBe(true);
    expect(isTypingTarget(el("SELECT"))).toBe(true);
  });

  it("is true for contenteditable", () => {
    expect(isTypingTarget(el("DIV", {}, true))).toBe(true);
    expect(isTypingTarget(el("DIV", { contenteditable: "true" }))).toBe(true);
    expect(isTypingTarget(el("DIV", { contenteditable: "" }))).toBe(true);
  });

  it("is false for other elements and non-text inputs", () => {
    expect(isTypingTarget(el("DIV"))).toBe(false);
    expect(isTypingTarget(el("BUTTON"))).toBe(false);
    expect(isTypingTarget(el("CANVAS"))).toBe(false);
    expect(isTypingTarget(el("INPUT", { type: "checkbox" }))).toBe(false);
    expect(isTypingTarget(el("DIV", { contenteditable: "false" }))).toBe(false);
  });

  it("is false for null, undefined and non-objects", () => {
    expect(isTypingTarget(null)).toBe(false);
    expect(isTypingTarget(undefined)).toBe(false);
    expect(isTypingTarget("input")).toBe(false);
  });
});
