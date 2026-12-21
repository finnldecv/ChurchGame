import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAreaStore } from "../../stores/areaStore";
import { localPosition } from "./localPosition";
import { AREA_TRACKER_INTERVAL_MS, startAreaTracker } from "./useAreaTracker";

describe("startAreaTracker", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useAreaStore.setState({ area: null });
    Object.assign(localPosition, { x: 0, y: 0, z: 0 });
  });
  afterEach(() => vi.useRealTimers());

  it("reads the area from the position, now and then on a timer", () => {
    const stop = startAreaTracker();
    expect(useAreaStore.getState().area).toBe("courtyard");
    Object.assign(localPosition, { x: 0, z: -30 });
    expect(useAreaStore.getState().area).toBe("courtyard");
    vi.advanceTimersByTime(AREA_TRACKER_INTERVAL_MS);
    expect(useAreaStore.getState().area).toBe("nave");
    stop();
  });

  it("writes the store only when the area changes", () => {
    let writes = 0;
    const stopWatching = useAreaStore.subscribe(() => writes++);
    const stop = startAreaTracker();
    vi.advanceTimersByTime(AREA_TRACKER_INTERVAL_MS * 10);
    expect(writes).toBe(1);
    stop();
    stopWatching();
  });

  it("clears the area and stops the timer when stopped", () => {
    const stop = startAreaTracker();
    stop();
    expect(useAreaStore.getState().area).toBeNull();
    Object.assign(localPosition, { x: 0, z: -30 });
    vi.advanceTimersByTime(AREA_TRACKER_INTERVAL_MS * 3);
    expect(useAreaStore.getState().area).toBeNull();
  });

  it("is outside every area off the map", () => {
    Object.assign(localPosition, { x: 500, z: 500 });
    const stop = startAreaTracker();
    expect(useAreaStore.getState().area).toBeNull();
    stop();
  });
});
