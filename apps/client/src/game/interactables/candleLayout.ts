import { CANDLE_SLOTS, CANDLE_SLOT_IDS } from "@church/shared";

// Where each candle sits, in world coordinates (Spec 25). Pure data: `Candles.tsx` writes it into
// instance matrices. The stand's height and holder match `furnitureParts.ts`.

export const STAND_TOP_Y = 0.9 + 0.06; // table height plus the slot holder
export const CANDLE_BODY_HEIGHT = 0.2;
export const CANDLE_BODY_WIDTH = 0.07;
export const CANDLE_FLAME_HEIGHT = 0.1;
export const CANDLE_FLAME_BASE_Y = STAND_TOP_Y + CANDLE_BODY_HEIGHT;
export const CANDLE_GLOW_SIZE = 0.55;
/** Height of the one point light (Beautiful) above the stand. */
export const CANDLE_LIGHT_HEIGHT = 1.7;

export interface CandlePosition {
  x: number;
  z: number;
  /** A fixed offset in radians, so candles do not flicker in step. */
  phase: number;
}

const POSITIONS: ReadonlyMap<string, CandlePosition> = new Map(
  CANDLE_SLOTS.map((slot, index) => [slot.id, { x: slot.x, z: slot.z, phase: index * 1.7 }]),
);

/** The world position of a slot's candle, or undefined for an unknown slot id. */
export function candlePosition(slotId: string): CandlePosition | undefined {
  return POSITIONS.get(slotId);
}

/** The point light's place: the middle of the slots. */
export function candleLightPosition(): { x: number; y: number; z: number } {
  let x = 0;
  let z = 0;
  for (const slot of CANDLE_SLOTS) {
    x += slot.x;
    z += slot.z;
  }
  return { x: x / CANDLE_SLOTS.length, y: CANDLE_LIGHT_HEIGHT, z: z / CANDLE_SLOTS.length };
}

export const CANDLE_MAX = CANDLE_SLOT_IDS.length;

/** Intensity of the single point light for `count` burning candles. 0 for none. */
export function candleLightIntensity(count: number): number {
  return Math.min(count, CANDLE_MAX) * 0.35;
}
