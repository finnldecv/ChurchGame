import { describe, expect, it } from "vitest";
import {
  clampBaseCenter,
  computeJoystick,
  createJoystickReading,
  resetJoystick,
} from "./joystickMath";

const R = 60;

describe("computeJoystick", () => {
  it("is zero inside the dead zone", () => {
    const out = computeJoystick(3, 3, createJoystickReading(), R);
    expect(out).toMatchObject({ x: 0, y: 0, magnitude: 0, run: false });
  });

  it("pushing up the screen is forward", () => {
    const out = computeJoystick(0, -30, createJoystickReading(), R);
    expect(out.x).toBeCloseTo(0);
    expect(out.y).toBeCloseTo(1);
    expect(out.magnitude).toBeCloseTo(0.5);
  });

  it("pushing right is right", () => {
    const out = computeJoystick(40, 0, createJoystickReading(), R);
    expect(out.x).toBeCloseTo(1);
    expect(out.y).toBeCloseTo(0);
  });

  it("clamps the knob and the deflection at the base radius", () => {
    const out = computeJoystick(300, 0, createJoystickReading(), R);
    expect(out.knobX).toBeCloseTo(R);
    expect(out.magnitude).toBe(1);
  });

  it("walks below 85 percent and runs from it", () => {
    expect(computeJoystick(0, -0.84 * R, createJoystickReading(), R).run).toBe(false);
    expect(computeJoystick(0, -0.85 * R, createJoystickReading(), R).run).toBe(true);
    expect(computeJoystick(0, -R, createJoystickReading(), R).run).toBe(true);
  });

  it("returns a unit direction", () => {
    const out = computeJoystick(30, -30, createJoystickReading(), R);
    expect(Math.hypot(out.x, out.y)).toBeCloseTo(1);
  });

  it("reset gives a zero vector", () => {
    const out = computeJoystick(50, 0, createJoystickReading(), R);
    resetJoystick(out);
    expect(out).toEqual(createJoystickReading());
  });
});

describe("clampBaseCenter", () => {
  it("keeps the base on screen", () => {
    expect(clampBaseCenter(5, 400, R)).toBe(R);
    expect(clampBaseCenter(395, 400, R)).toBe(340);
    expect(clampBaseCenter(200, 400, R)).toBe(200);
  });
});
