import {
  JOYSTICK_BASE_PX,
  JOYSTICK_DEAD_ZONE,
  JOYSTICK_RUN_THRESHOLD,
} from "../../settings/touchSettings";

export interface JoystickReading {
  /** Unit direction, right positive. Zero inside the dead zone. */
  x: number;
  /** Unit direction, forward (up the screen) positive. */
  y: number;
  /** Deflection from 0 to 1, after the dead zone. */
  magnitude: number;
  run: boolean;
  /** Where to draw the knob, in pixels from the base center (clamped to the base radius). */
  knobX: number;
  knobY: number;
}

export function createJoystickReading(): JoystickReading {
  return { x: 0, y: 0, magnitude: 0, run: false, knobX: 0, knobY: 0 };
}

/**
 * Turns the finger's offset from where the joystick started (screen pixels, y down) into a
 * movement reading. Writes into `out`. The vector is clamped to the base radius, so a finger
 * far outside the base is a full deflection; inside the dead zone the reading is zero.
 */
export function computeJoystick(
  dx: number,
  dy: number,
  out: JoystickReading,
  radius: number = JOYSTICK_BASE_PX / 2,
  deadZone: number = JOYSTICK_DEAD_ZONE,
  runThreshold: number = JOYSTICK_RUN_THRESHOLD,
): JoystickReading {
  const distance = Math.hypot(dx, dy);
  const clamped = Math.min(distance, radius);
  const scale = distance > 0 ? clamped / distance : 0;
  out.knobX = dx * scale;
  out.knobY = dy * scale;

  const deflection = radius > 0 ? clamped / radius : 0;
  if (deflection < deadZone || distance === 0) {
    out.x = 0;
    out.y = 0;
    out.magnitude = 0;
    out.run = false;
    return out;
  }
  out.x = dx / distance;
  out.y = -dy / distance;
  out.magnitude = deflection;
  out.run = deflection >= runThreshold;
  return out;
}

/** The finger lifted: no movement, knob back at the center. */
export function resetJoystick(out: JoystickReading): JoystickReading {
  out.x = 0;
  out.y = 0;
  out.magnitude = 0;
  out.run = false;
  out.knobX = 0;
  out.knobY = 0;
  return out;
}

/** Keeps the base fully on screen: its center stays one radius from each edge. */
export function clampBaseCenter(value: number, size: number, radius: number): number {
  if (size <= radius * 2) return size / 2;
  return Math.min(size - radius, Math.max(radius, value));
}
