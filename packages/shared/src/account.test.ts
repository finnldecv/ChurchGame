import { describe, expect, it } from "vitest";
import { accountLinkRequestSchema, accountLinkResponseSchema, authTokenSchema } from "./api";
import { AUTH_TOKEN_MAX_LENGTH, GUEST_TOKEN_MAX_LENGTH } from "./constants";

describe("authTokenSchema", () => {
  it("takes a session token longer than a guest token, up to 4096", () => {
    expect(authTokenSchema.safeParse("a".repeat(GUEST_TOKEN_MAX_LENGTH + 1)).success).toBe(true);
    expect(authTokenSchema.safeParse("a".repeat(AUTH_TOKEN_MAX_LENGTH)).success).toBe(true);
    expect(authTokenSchema.safeParse("a".repeat(AUTH_TOKEN_MAX_LENGTH + 1)).success).toBe(false);
    expect(authTokenSchema.safeParse("").success).toBe(false);
  });
});

describe("account link schemas", () => {
  it("takes an optional guest token of guest-token size", () => {
    expect(accountLinkRequestSchema.parse({})).toEqual({});
    expect(accountLinkRequestSchema.parse({ guestToken: "a.b" })).toEqual({ guestToken: "a.b" });
    const long = "a".repeat(GUEST_TOKEN_MAX_LENGTH + 1);
    expect(accountLinkRequestSchema.safeParse({ guestToken: long }).success).toBe(false);
    expect(accountLinkRequestSchema.safeParse({ guestToken: 5 }).success).toBe(false);
  });

  it("answers with the user id", () => {
    const userId = "11111111-1111-4111-8111-111111111111";
    expect(accountLinkResponseSchema.parse({ data: { userId } })).toEqual({ data: { userId } });
  });
});
