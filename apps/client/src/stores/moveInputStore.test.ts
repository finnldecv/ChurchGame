import { beforeEach, describe, expect, it } from "vitest";
import {
  claimJoystickPointer,
  releaseJoystick,
  useMoveInputStore,
  writeMoveInput,
} from "./moveInputStore";

describe("moveInputStore", () => {
  beforeEach(() => releaseJoystick());

  it("is mutated without notifying subscribers", () => {
    let calls = 0;
    const unsubscribe = useMoveInputStore.subscribe(() => calls++);
    writeMoveInput(0, 1, 1, true);
    claimJoystickPointer(4);
    unsubscribe();
    expect(calls).toBe(0);
    const state = useMoveInputStore.getState();
    expect(state.y).toBe(1);
    expect(state.run).toBe(true);
    expect(state.pointerId).toBe(4);
  });

  it("release zeroes the vector and frees the pointer", () => {
    writeMoveInput(1, 0, 0.5, false);
    claimJoystickPointer(2);
    releaseJoystick();
    expect(useMoveInputStore.getState()).toMatchObject({
      x: 0,
      y: 0,
      magnitude: 0,
      run: false,
      pointerId: -1,
    });
  });
});
