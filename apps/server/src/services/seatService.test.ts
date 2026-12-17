import { describe, expect, it } from "vitest";
import { SEATS } from "@church/shared";
import { ChurchState } from "../rooms/schema/ChurchState";
import { Player } from "../rooms/schema/Player";
import { createSeatService } from "./seatService";

function setup(sessions: string[] = ["a", "b", "c"]) {
  const state = new ChurchState();
  for (const id of sessions) {
    const player = new Player();
    player.id = id;
    state.players.set(id, player);
  }
  return { state, service: createSeatService(state) };
}

const SEAT_A = SEATS[0]!.id;
const SEAT_B = SEATS[1]!.id;

/** The invariant: every taken seat has one owner who holds exactly that seat, and every holder is in the map. */
function expectConsistent(state: ChurchState) {
  const owners = new Map<string, string>();
  state.seats.forEach((owner, seatId) => {
    expect(owners.has(owner), `${owner} owns two seats`).toBe(false);
    owners.set(owner, seatId);
    expect(state.players.get(owner)?.seatId, `${seatId} owner ${owner}`).toBe(seatId);
  });
  state.players.forEach((player, id) => {
    if (player.seatId === "") expect(owners.has(id)).toBe(false);
    else expect(state.seats.get(player.seatId)).toBe(id);
  });
}

describe("seatService", () => {
  it("occupies a free seat and writes both places", () => {
    const { state, service } = setup();
    expect(service.occupy(SEAT_A, "a")).toBe(true);
    expect(state.seats.get(SEAT_A)).toBe("a");
    expect(state.players.get("a")!.seatId).toBe(SEAT_A);
    expect(service.seatOf("a")).toBe(SEAT_A);
    expect(service.isOccupied(SEAT_A)).toBe(true);
    expectConsistent(state);
  });

  it("refuses a taken seat, and the first owner keeps it", () => {
    const { state, service } = setup();
    service.occupy(SEAT_A, "a");
    expect(service.occupy(SEAT_A, "b")).toBe(false);
    expect(state.seats.get(SEAT_A)).toBe("a");
    expect(service.seatOf("b")).toBe("");
    expectConsistent(state);
  });

  it("refuses a second seat for a sitter", () => {
    const { state, service } = setup();
    service.occupy(SEAT_A, "a");
    expect(service.occupy(SEAT_B, "a")).toBe(false);
    expect(service.isOccupied(SEAT_B)).toBe(false);
    expect(service.seatOf("a")).toBe(SEAT_A);
    expectConsistent(state);
  });

  it("refuses an unknown seat and an unknown session", () => {
    const { state, service } = setup();
    expect(service.occupy("seat:nope:0", "a")).toBe(false);
    expect(service.occupy(SEAT_A, "ghost")).toBe(false);
    expect(state.seats.size).toBe(0);
  });

  it("releases and frees the seat for someone else", () => {
    const { state, service } = setup();
    service.occupy(SEAT_A, "a");
    expect(service.release("a")).toBe(SEAT_A);
    expect(service.seatOf("a")).toBe("");
    expect(service.isOccupied(SEAT_A)).toBe(false);
    expect(service.occupy(SEAT_A, "b")).toBe(true);
    expectConsistent(state);
  });

  it("releases nothing for a session that holds no seat", () => {
    const { state, service } = setup();
    expect(service.release("a")).toBe("");
    expect(service.release("ghost")).toBe("");
    expectConsistent(state);
  });

  it("releases by session even after the player is gone", () => {
    const { state, service } = setup();
    service.occupy(SEAT_A, "a");
    state.players.delete("a");
    expect(service.release("a")).toBe(SEAT_A);
    expect(service.isOccupied(SEAT_A)).toBe(false);
  });

  it("clear frees everything", () => {
    const { state, service } = setup();
    service.occupy(SEAT_A, "a");
    service.occupy(SEAT_B, "b");
    service.clear();
    expect(state.seats.size).toBe(0);
    expect(service.seatOf("a")).toBe("");
    expectConsistent(state);
  });

  it("keeps the invariant over hundreds of random operations", () => {
    const sessions = Array.from({ length: 12 }, (_, i) => `s${i}`);
    const { state, service } = setup(sessions);
    // A small pool of seats so collisions are common. A fixed seed keeps a failure reproducible.
    const pool = SEATS.slice(0, 8).map((seat) => seat.id);
    let seed = 12345;
    const random = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
    const pick = <T>(list: readonly T[]) => list[Math.floor(random() * list.length)]!;
    for (let i = 0; i < 800; i++) {
      const session = pick(sessions);
      const roll = random();
      if (roll < 0.55) service.occupy(pick(pool), session);
      else if (roll < 0.9) service.release(session);
      else if (roll < 0.95) {
        // A player leaves (release first, as the room does) and a new one joins under the same id.
        service.release(session);
        state.players.delete(session);
        const fresh = new Player();
        fresh.id = session;
        state.players.set(session, fresh);
      } else service.clear();
      expectConsistent(state);
    }
  });
});
