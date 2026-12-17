import { describe, expect, it } from "vitest";
import { CHAT_MAX_LENGTH } from "./constants";
import {
  MESSAGE,
  blockListMessageSchema,
  hiddenPlayersSchema,
  reportMessageSchema,
  reportResultSchema,
  chatMessageRequestSchema,
  chatMessageSchema,
  chatRejectedSchema,
  moveMessageSchema,
  positionCorrectionSchema,
} from "./messages";

const valid = { x: 1, y: 0, z: -2.5, rotY: 3.14, anim: "walk" };

describe("moveMessageSchema", () => {
  it("names the move message", () => {
    expect(MESSAGE.move).toBe("move");
  });

  it("accepts a valid payload", () => {
    expect(moveMessageSchema.safeParse(valid).success).toBe(true);
  });

  it.each([
    ["missing field", { x: 1, y: 0, z: 0, anim: "idle" }],
    ["NaN", { ...valid, x: Number.NaN }],
    ["Infinity", { ...valid, z: Number.POSITIVE_INFINITY }],
    ["string coordinate", { ...valid, y: "0" }],
    ["unknown anim", { ...valid, anim: "fly" }],
    ["not an object", "move"],
  ])("rejects %s", (_label, payload) => {
    expect(moveMessageSchema.safeParse(payload).success).toBe(false);
  });
});

describe("move teleport flag", () => {
  it("accepts teleport: true and rejects other values", () => {
    expect(moveMessageSchema.safeParse({ ...valid, teleport: true }).success).toBe(true);
    expect(moveMessageSchema.safeParse({ ...valid, teleport: false }).success).toBe(false);
    expect(moveMessageSchema.safeParse({ ...valid, teleport: "yes" }).success).toBe(false);
  });
});

describe("positionCorrectionSchema", () => {
  it("names the correction message", () => {
    expect(MESSAGE.positionCorrection).toBe("positionCorrection");
  });

  it("accepts a pose and rejects bad numbers", () => {
    expect(positionCorrectionSchema.safeParse({ x: 1, y: 0, z: 2, rotY: 0.5 }).success).toBe(true);
    expect(positionCorrectionSchema.safeParse({ x: 1, y: 0, z: 2 }).success).toBe(false);
    expect(positionCorrectionSchema.safeParse({ x: Number.NaN, y: 0, z: 2, rotY: 0 }).success).toBe(
      false,
    );
  });
});

describe("chat messages", () => {
  it("names the three chat messages", () => {
    expect(MESSAGE.chat).toBe("chat");
    expect(MESSAGE.chatMessage).toBe("chatMessage");
    expect(MESSAGE.chatRejected).toBe("chatRejected");
  });

  it("accepts a request with text, including text a little over the limit", () => {
    expect(chatMessageRequestSchema.safeParse({ text: "hello" }).success).toBe(true);
    expect(
      chatMessageRequestSchema.safeParse({ text: "a".repeat(CHAT_MAX_LENGTH + 10) }).success,
    ).toBe(true);
  });

  it.each([
    ["missing text", {}],
    ["non-string text", { text: 5 }],
    ["null text", { text: null }],
    ["oversize text", { text: "a".repeat(CHAT_MAX_LENGTH * 4 + 1) }],
    ["not an object", "hi"],
  ])("rejects a request with %s", (_label, payload) => {
    expect(chatMessageRequestSchema.safeParse(payload).success).toBe(false);
  });

  it("accepts a delivered message and rejects one with a missing field", () => {
    const message = { id: "1", senderId: "abc", name: "Ann", text: "hi", at: 1700000000000 };
    expect(chatMessageSchema.safeParse(message).success).toBe(true);
    expect(chatMessageSchema.safeParse({ ...message, text: undefined }).success).toBe(false);
    expect(chatMessageSchema.safeParse({ ...message, at: "now" }).success).toBe(false);
  });

  it("accepts a rejection with and without retryAfterMs, and rejects an unknown reason", () => {
    expect(chatRejectedSchema.safeParse({ reason: "rate_limited" }).success).toBe(true);
    expect(chatRejectedSchema.safeParse({ reason: "slow_mode", retryAfterMs: 2000 }).success).toBe(
      true,
    );
    expect(chatRejectedSchema.safeParse({ reason: "banned" }).success).toBe(false);
    expect(chatRejectedSchema.safeParse({ reason: "slow_mode", retryAfterMs: -1 }).success).toBe(
      false,
    );
  });
});

describe("block list messages", () => {
  it("names the new messages", () => {
    expect(MESSAGE.blockList).toBe("blockList");
    expect(MESSAGE.hiddenPlayers).toBe("hiddenPlayers");
  });

  it("accepts an envelope of any entries but caps its size", () => {
    expect(blockListMessageSchema.safeParse({ entries: [{ key: "x" }] }).success).toBe(true);
    expect(blockListMessageSchema.safeParse({ entries: new Array(201).fill(1) }).success).toBe(
      false,
    );
    expect(blockListMessageSchema.safeParse({ entries: "no" }).success).toBe(false);
    expect(blockListMessageSchema.safeParse(null).success).toBe(false);
  });

  it("checks the hidden list", () => {
    expect(hiddenPlayersSchema.safeParse({ ids: ["a", "b"] }).success).toBe(true);
    expect(hiddenPlayersSchema.safeParse({ ids: [1] }).success).toBe(false);
  });
});

describe("report messages", () => {
  it("names the messages", () => {
    expect(MESSAGE.report).toBe("report");
    expect(MESSAGE.reportResult).toBe("reportResult");
  });

  it("accepts a session id and a known reason only", () => {
    expect(reportMessageSchema.safeParse({ targetId: "abc", reason: "spam" }).success).toBe(true);
    expect(reportMessageSchema.safeParse({ targetId: "abc", reason: "rude" }).success).toBe(false);
    expect(reportMessageSchema.safeParse({ targetId: "", reason: "spam" }).success).toBe(false);
    expect(
      reportMessageSchema.safeParse({ targetId: "x".repeat(65), reason: "spam" }).success,
    ).toBe(false);
    expect(reportMessageSchema.safeParse({ reason: "spam" }).success).toBe(false);
    expect(reportMessageSchema.safeParse(null).success).toBe(false);
  });

  it("checks the result", () => {
    expect(reportResultSchema.safeParse({ ok: true }).success).toBe(true);
    expect(reportResultSchema.safeParse({ ok: false, reason: "duplicate" }).success).toBe(true);
    expect(reportResultSchema.safeParse({ ok: false, reason: "other" }).success).toBe(false);
  });
});
