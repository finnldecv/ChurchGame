import { describe, expect, it } from "vitest";
import {
  friendAcceptPath,
  friendHallPath,
  friendHallResponseSchema,
  friendPath,
  friendRequestMessageSchema,
  friendRequestResultSchema,
  friendsResponseSchema,
} from "./friends";

const item = {
  id: "0b0f5a1e-2c1a-4f55-9a1e-111111111111",
  name: "Ann",
  userKey: "abc",
  status: "accepted",
  incoming: false,
};

describe("friend messages", () => {
  it("takes a session id and nothing else", () => {
    expect(friendRequestMessageSchema.parse({ targetId: "s1" })).toEqual({ targetId: "s1" });
    for (const bad of [{}, { targetId: "" }, { targetId: "x".repeat(65) }, "s1", null]) {
      expect(friendRequestMessageSchema.safeParse(bad).success).toBe(false);
    }
    expect(friendRequestMessageSchema.safeParse({ targetId: "s1", userId: "u" }).success).toBe(
      false,
    );
  });

  it("knows the fixed failure reasons only", () => {
    expect(friendRequestResultSchema.safeParse({ ok: true }).success).toBe(true);
    expect(friendRequestResultSchema.safeParse({ ok: false, reason: "limit" }).success).toBe(true);
    expect(friendRequestResultSchema.safeParse({ ok: false, reason: "blocked" }).success).toBe(
      false,
    );
  });
});

describe("friend responses", () => {
  it("builds the paths", () => {
    expect(friendPath("a/b")).toBe("/api/friends/a%2Fb");
    expect(friendAcceptPath("x")).toBe("/api/friends/x/accept");
    expect(friendHallPath("x")).toBe("/api/friends/x/hall");
  });

  it("reads items with and without a hall, and drops anything extra", () => {
    const parsed = friendsResponseSchema.parse({
      data: { items: [item, { ...item, hall: 2, userId: "secret", roomId: "r" }] },
    });
    expect(parsed.data.items[0]).toEqual(item);
    expect(parsed.data.items[1]).toEqual({ ...item, hall: 2 });
  });

  it("reads a hall to join", () => {
    expect(friendHallResponseSchema.parse({ data: { roomId: "r1", hall: 2 } }).data).toEqual({
      roomId: "r1",
      hall: 2,
    });
  });
});
