import { create } from "zustand";

/**
 * The virtual joystick's output. A plain object that the joystick mutates through `getState()`
 * on every pointer move and `Player` reads every frame: nothing subscribes to it, so no React
 * render happens per move. `x` is right and `y` is forward in camera space; the direction is a
 * unit vector (or zero), `magnitude` is the deflection (0 to 1).
 */
interface MoveInputState {
  x: number;
  y: number;
  magnitude: number;
  run: boolean;
  /** The pointer that owns the joystick, or -1. The camera and the ground ignore it. */
  pointerId: number;
}

export const useMoveInputStore = create<MoveInputState>(() => ({
  x: 0,
  y: 0,
  magnitude: 0,
  run: false,
  pointerId: -1,
}));

/** Mutates in place: no `set`, so no subscriber is notified and nothing is allocated. */
export function writeMoveInput(x: number, y: number, magnitude: number, run: boolean): void {
  const state = useMoveInputStore.getState();
  state.x = x;
  state.y = y;
  state.magnitude = magnitude;
  state.run = run;
}

export function claimJoystickPointer(pointerId: number): void {
  useMoveInputStore.getState().pointerId = pointerId;
}

export function releaseJoystick(): void {
  const state = useMoveInputStore.getState();
  state.x = 0;
  state.y = 0;
  state.magnitude = 0;
  state.run = false;
  state.pointerId = -1;
}
