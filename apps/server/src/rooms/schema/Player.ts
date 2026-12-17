import { Schema, type } from "@colyseus/schema";

// Minimal state: only what clients need to render. The guest id stays private.
export class Player extends Schema {
  @type("string") id = "";
  @type("string") name = "";
  /** Public pseudonym of the guest (services/userKey.ts). Stable across sessions; not the guest id. */
  @type("string") userKey = "";
  @type("number") x = 0;
  @type("number") y = 0;
  @type("number") z = 0;
  @type("number") rotY = 0;
  /** An AnimationName from shared/movement.ts. */
  @type("string") anim = "idle";
  /**
   * The emote being played ("" when none), an EmoteName from shared/emotes.ts. Set and cleared
   * only by the server. Separate from `anim`, which stays locomotion (idle, walk, run).
   */
  @type("string") emote = "";
}
