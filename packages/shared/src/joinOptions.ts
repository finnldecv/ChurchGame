import { z } from "zod";
import { authTokenSchema } from "./api";
import { avatarSchema } from "./avatar";
import { displayNameSchema } from "./names";

/** Options a client passes to `joinOrCreate`. Validated in `ChurchRoom.onAuth`. */
export const joinOptionsSchema = z.object({
  /** A guest token or a session token. */
  token: authTokenSchema,
  name: displayNameSchema,
  /** Missing means `DEFAULT_AVATAR` (an older client or a script). Present but invalid is refused. */
  avatar: avatarSchema.optional(),
});

export type JoinOptions = z.input<typeof joinOptionsSchema>;
