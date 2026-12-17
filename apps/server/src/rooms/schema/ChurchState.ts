import { MapSchema, Schema, type } from "@colyseus/schema";
import { Player } from "./Player";

// Candles and seats are added in Phase 4 as described in architecture.md.
export class ChurchState extends Schema {
  /** Keyed by session id. */
  @type({ map: Player }) players = new MapSchema<Player>();
}
