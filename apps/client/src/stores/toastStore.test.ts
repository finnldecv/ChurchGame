import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TOAST_DURATION_MS, TOAST_MAX_VISIBLE, showToast, useToastStore } from "./toastStore";

const texts = () => useToastStore.getState().toasts.map((t) => t.text);

describe("toastStore", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    for (const toast of useToastStore.getState().toasts) useToastStore.getState().dismiss(toast.id);
  });
  afterEach(() => vi.useRealTimers());

  it("shows a toast and dismisses it after 4 seconds", () => {
    showToast("Saved");
    expect(texts()).toEqual(["Saved"]);
    vi.advanceTimersByTime(TOAST_DURATION_MS - 1);
    expect(texts()).toEqual(["Saved"]);
    vi.advanceTimersByTime(1);
    expect(texts()).toEqual([]);
  });

  it("stacks toasts, each with its own timer", () => {
    showToast("one");
    vi.advanceTimersByTime(1000);
    showToast("two");
    expect(texts()).toEqual(["one", "two"]);
    vi.advanceTimersByTime(TOAST_DURATION_MS - 1000);
    expect(texts()).toEqual(["two"]);
    vi.advanceTimersByTime(1000);
    expect(texts()).toEqual([]);
  });

  it("shows at most three, dropping the oldest", () => {
    for (const text of ["a", "b", "c", "d"]) showToast(text);
    expect(texts()).toEqual(["b", "c", "d"]);
    expect(TOAST_MAX_VISIBLE).toBe(3);
    vi.advanceTimersByTime(TOAST_DURATION_MS);
    expect(texts()).toEqual([]);
  });

  it("dismiss removes one toast at once", () => {
    showToast("a");
    showToast("b");
    useToastStore.getState().dismiss(useToastStore.getState().toasts[0]!.id);
    expect(texts()).toEqual(["b"]);
  });
});
