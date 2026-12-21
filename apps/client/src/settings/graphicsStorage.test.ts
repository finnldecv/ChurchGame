import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  GRAPHICS_STORAGE_KEY,
  LIGHTING_STORAGE_KEY,
  loadLighting,
  loadPreset,
  saveLighting,
  savePreset,
} from "./graphicsStorage";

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

describe("lighting storage", () => {
  beforeEach(() => vi.stubGlobal("localStorage", fakeStorage()));
  afterEach(() => vi.unstubAllGlobals());

  it("is day when nothing is stored", () => {
    expect(loadLighting()).toBe("day");
  });

  it("round-trips a mood without touching the preset key", () => {
    saveLighting("evening");
    expect(loadLighting()).toBe("evening");
    expect(loadPreset()).toBeNull();
  });

  it("reads a bad value as day", () => {
    vi.stubGlobal("localStorage", fakeStorage({ [LIGHTING_STORAGE_KEY]: "midnight" }));
    expect(loadLighting()).toBe("day");
    vi.stubGlobal("localStorage", fakeStorage({ [LIGHTING_STORAGE_KEY]: '{"a":1}' }));
    expect(loadLighting()).toBe("day");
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
    expect(loadLighting()).toBe("day");
    expect(() => saveLighting("evening")).not.toThrow();
  });
});
