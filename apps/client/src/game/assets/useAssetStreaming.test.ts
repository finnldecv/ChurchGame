import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetAssetStore, useAssetStore } from "../../stores/assetStore";
import { resetWarnings } from "./assetManifest";
import { waitForSettled } from "./useAssetStreaming";

describe("waitForSettled", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetAssetStore();
    resetWarnings();
  });
  afterEach(() => vi.useRealTimers());

  it("resolves at once for an asset that has already settled", async () => {
    useAssetStore.getState().markSettled("area-nave", "loaded");
    await expect(waitForSettled("area-nave")).resolves.toBeUndefined();
  });

  it("resolves when the asset settles, as a model or as a fallback", async () => {
    let done = false;
    const waiting = waitForSettled("area-nave").then(() => (done = true));
    await Promise.resolve();
    expect(done).toBe(false);
    useAssetStore.getState().markSettled("area-nave", "fallback");
    await waiting;
    expect(done).toBe(true);
  });

  it("ignores other assets", async () => {
    let done = false;
    void waitForSettled("area-nave", 1000).then(() => (done = true));
    useAssetStore.getState().markSettled("prop-pew", "loaded");
    await Promise.resolve();
    expect(done).toBe(false);
  });

  it("gives up after the timeout with one warning", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const waiting = waitForSettled("area-nave", 1000);
    await vi.advanceTimersByTimeAsync(1000);
    await waiting;
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toContain("area-nave");
    warn.mockRestore();
  });
});
