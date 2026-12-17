import { z } from "zod";
import { guestTokenSchema } from "./api";
import { displayNameSchema } from "./names";

/** Options a client passes to `joinOrCreate`. Validated in `ChurchRoom.onAuth`. */
export const joinOptionsSchema = z.object({
  token: guestTokenSchema,
  name: displayNameSchema,
});

export type JoinOptions = z.input<typeof joinOptionsSchema>;
