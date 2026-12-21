import { beforeEach, describe, expect, it } from "vitest";
import { initialInputMode, modeFromPointerType, useInputModeStore } from "./inputModeStore";

describe("inputModeStore", () => {
  beforeEach(() => useInputModeStore.setState({ mode: "mouse" }));

  it("starts as touch only on a coarse primary pointer", () => {
    expect(initialInputMode(true)).toBe("touch");
    expect(initialInputMode(false)).toBe("mouse");
  });

  it("maps pointer types", () => {
    expect(modeFromPointerType("touch")).toBe("touch");
    expect(modeFromPointerType("mouse")).toBe("mouse");
    expect(modeFromPointerType("pen")).toBe("mouse");
    expect(modeFromPointerType("")).toBeNull();
  });

  it("switches to touch on a first touch and back on a later mouse event", () => {
    useInputModeStore.getState().setMode("touch");
    expect(useInputModeStore.getState().mode).toBe("touch");
    useInputModeStore.getState().setMode("mouse");
    expect(useInputModeStore.getState().mode).toBe("mouse");
  });

  it("does not notify when the mode is unchanged", () => {
    let calls = 0;
    const unsubscribe = useInputModeStore.subscribe(() => calls++);
    useInputModeStore.getState().setMode("mouse");
    unsubscribe();
    expect(calls).toBe(0);
  });
});
