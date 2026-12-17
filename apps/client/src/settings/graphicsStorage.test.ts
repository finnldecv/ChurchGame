import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GRAPHICS_STORAGE_KEY, loadPreset, savePreset } from "./graphicsStorage";

function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  };
}

describe("graphicsStorage", () => {
  beforeEach(() => vi.stubGlobal("localStorage", fakeStorage()));
  afterEach(() => vi.unstubAllGlobals());

  it("returns null when nothing is stored", () => {
    expect(loadPreset()).toBeNull();
  });

  it("round-trips a preset", () => {
    savePreset("beautiful");
    expect(loadPreset()).toBe("beautiful");
  });

  it("ignores corrupted values", () => {
    vi.stubGlobal("localStorage", fakeStorage({ [GRAPHICS_STORAGE_KEY]: "{not a preset" }));
    expect(loadPreset()).toBeNull();
  });

  it("survives a throwing localStorage", () => {
    const throwing = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("denied");
      },
    };
    vi.stubGlobal("localStorage", throwing);
    expect(loadPreset()).toBeNull();
    expect(() => savePreset("balanced")).not.toThrow();
  });
});
