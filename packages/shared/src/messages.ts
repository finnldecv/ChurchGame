import { z } from "zod";
import { PLAYER_ANIMATIONS } from "./movement";

/** Client → server message names. Later phases add keys. */
export const MESSAGE = {
  move: "move",
} as const;

export type MessageName = (typeof MESSAGE)[keyof typeof MESSAGE];

// Types only. Range and speed checks belong to the server handler (Spec 12).
export const moveMessageSchema = z.object({
  x: z.number().finite(),
  y: z.number().finite(),
  z: z.number().finite(),
  rotY: z.number().finite(),
  anim: z.enum(PLAYER_ANIMATIONS),
});

export type MoveMessage = z.infer<typeof moveMessageSchema>;
