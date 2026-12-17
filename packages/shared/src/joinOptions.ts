import { z } from "zod";
import { guestTokenSchema } from "./api";
import { avatarSchema } from "./avatar";
import { displayNameSchema } from "./names";

/** Options a client passes to `joinOrCreate`. Validated in `ChurchRoom.onAuth`. */
export const joinOptionsSchema = z.object({
  token: guestTokenSchema,
  name: displayNameSchema,
  /** Missing means `DEFAULT_AVATAR` (an older client or a script). Present but invalid is refused. */
  avatar: avatarSchema.optional(),
});

export type JoinOptions = z.input<typeof joinOptionsSchema>;
