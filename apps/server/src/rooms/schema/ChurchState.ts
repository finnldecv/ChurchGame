import { MapSchema, Schema, type } from "@colyseus/schema";
import { Candle } from "./Candle";
import { Player } from "./Player";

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
  /**
   * Burning candles by slot id (shared/candles.ts), the same in every hall. Written only by the
   * room's reconcile against the app-wide `candleService`.
   */
  @type({ map: Candle }) candles = new MapSchema<Candle>();
}
