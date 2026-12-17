import { EMOTES, type EmoteName } from "@church/shared";

/** Where one wedge button sits, in px from the wheel's center (x right, y down). */
export interface WedgePosition {
  emote: EmoteName;
  /** Angle in degrees, clockwise from straight up. */
  angleDegrees: number;
  x: number;
  y: number;
}

/**
 * The wedges of the wheel, clockwise from the top: wave on top, bow right, pray bottom, kneel
 * left. The order is also the keyboard order and the number keys (1 to 4). Pure.
 */
export function wedgePositions(radius: number): WedgePosition[] {
  const step = 360 / EMOTES.length;
  return EMOTES.map((emote, index) => {
    const angleDegrees = index * step;
    const radians = (angleDegrees * Math.PI) / 180;
    return {
      emote,
      angleDegrees,
      // Round away float dust (sin(180°) is not exactly 0) so layouts and tests are stable.
      x: Math.round(Math.sin(radians) * radius * 1000) / 1000 + 0,
      y: Math.round(-Math.cos(radians) * radius * 1000) / 1000 + 0,
    };
  });
}

export type RingKey = "ArrowRight" | "ArrowDown" | "ArrowLeft" | "ArrowUp" | "Home" | "End";

export function isRingKey(key: string): key is RingKey {
  return ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp", "Home", "End"].includes(key);
}

/**
 * The wedge to focus after an arrow key. Right and Down go clockwise, Left and Up go back,
 * and the ring wraps. `current` is -1 when no wedge has focus (the first press lands on an end).
 */
export function nextFocusIndex(
  current: number,
  key: RingKey,
  count: number = EMOTES.length,
): number {
  switch (key) {
    case "Home":
      return 0;
    case "End":
      return count - 1;
    case "ArrowRight":
    case "ArrowDown":
      return current < 0 ? 0 : (current + 1) % count;
    case "ArrowLeft":
    case "ArrowUp":
      return current < 0 ? count - 1 : (current - 1 + count) % count;
  }
}

/** The emote a number key picks ("1" to "4"), or undefined for any other key. */
export function emoteForNumberKey(key: string): EmoteName | undefined {
  if (!/^[1-9]$/.test(key)) return undefined;
  return EMOTES[Number(key) - 1];
}
