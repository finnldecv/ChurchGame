import { MapSchema, Schema, type } from "@colyseus/schema";
import { Player } from "./Player";

// Candles are added in Phase 4 as described in architecture.md.
export class ChurchState extends Schema {
  /** Hall number of this room (1, 2, ...). A label only, never an id. Set once on create. */
  @type("number") hall = 0;
  /** Keyed by session id. */
  @type({ map: Player }) players = new MapSchema<Player>();
  /**
   * Taken seats: seat id (shared/seats.ts) to the session id of the sitter. A seat that is not
   * a key is free. Written only by `services/seatService.ts`, together with `Player.seatId`.
   */
  @type({ map: "string" }) seats = new MapSchema<string>();
}
