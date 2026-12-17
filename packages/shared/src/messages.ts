import { z } from "zod";
import { PLAYER_ANIMATIONS } from "./movement";

/** Message names. `move` goes client → server; `positionCorrection` goes server → client. */
export const MESSAGE = {
  move: "move",
  positionCorrection: "positionCorrection",
} as const;

export type MessageName = (typeof MESSAGE)[keyof typeof MESSAGE];

// Types only. Range and speed checks belong to the server (movementValidator).
export const moveMessageSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
  z: z.number().finite(),
  rotY: z.number().finite(),
  anim: z.enum(PLAYER_ANIMATIONS),
  /**
   * Set by the client after a local respawn or spawn teleport, so the server does not read the
   * jump as speeding. Honoured only for positions inside the courtyard.
   */
  teleport: z.literal(true).optional(),
});

export type MoveMessage = z.infer<typeof moveMessageSchema>;

/** Server → client: "your last move was rejected, go back to this pose". */
export const positionCorrectionSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
  z: z.number().finite(),
  rotY: z.number().finite(),
});

export type PositionCorrection = z.infer<typeof positionCorrectionSchema>;
