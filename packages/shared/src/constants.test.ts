import { describe, expect, it } from "vitest";
import {
  DEFAULT_SERVER_PORT,
  MAX_PLAYERS_PER_ROOM,
  RECONNECT_GRACE_SECONDS,
  ROOM_NAME,
} from "./constants";

describe("shared constants", () => {
  it("has a non-empty room name", () => {
    expect(typeof ROOM_NAME).toBe("string");
    expect(ROOM_NAME.length).toBeGreaterThan(0);
  });

  it("has the agreed room capacity and port", () => {
    expect(MAX_PLAYERS_PER_ROOM).toBe(50);
    expect(DEFAULT_SERVER_PORT).toBe(2567);
  });

  it("has a positive reconnect grace window", () => {
    expect(RECONNECT_GRACE_SECONDS).toBeGreaterThan(0);
  });
});
