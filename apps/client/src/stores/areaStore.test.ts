import { beforeEach, describe, expect, it } from "vitest";
import { useAreaStore } from "./areaStore";

describe("areaStore", () => {
  beforeEach(() => useAreaStore.setState({ area: null }));

  it("starts with no area", () => {
    expect(useAreaStore.getState().area).toBeNull();
  });

  it("notifies only when the area changes", () => {
    let calls = 0;
    const stop = useAreaStore.subscribe(() => calls++);
    useAreaStore.getState().setArea("courtyard");
    useAreaStore.getState().setArea("courtyard");
    useAreaStore.getState().setArea("courtyard");
    expect(calls).toBe(1);
    useAreaStore.getState().setArea("nave");
    expect(calls).toBe(2);
    useAreaStore.getState().setArea(null);
    useAreaStore.getState().setArea(null);
    expect(calls).toBe(3);
    stop();
  });
});
