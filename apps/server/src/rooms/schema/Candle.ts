import { Schema, type } from "@colyseus/schema";

/**
 * A burning candle, mirrored into every room from the app-wide registry (Spec 25). The private
 * intention is never here (invariant 7): only the public one, or "". There is no guest id.
 */
export class Candle extends Schema {
  @type("string") id = "";
  @type("string") slotId = "";
  @type("string") ownerName = "";
  /** The owner's userKey, so a client can hide a muted or blocked owner's text. */
  @type("string") ownerKey = "";
  /** The public intention (filtered), or "" for a private candle or one with no text. */
  @type("string") intention = "";
  /** A candle style id from shared/candles.ts (Spec 52). */
  @type("string") styleId = "classic";
  /** When it goes out: ms since the epoch, UTC. */
  @type("number") expiresAt = 0;
}
