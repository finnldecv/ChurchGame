import { describe, expect, it } from "vitest";
import { GUEST_TOKEN_MAX_AGE_DAYS } from "@church/shared";
import { issueGuestToken, verifyGuestToken } from "./guestToken";

const SECRET = "test-secret-test-secret-test-secret-1234";
const DAY = 24 * 60 * 60 * 1000;
const NOW = 1_800_000_000_000;

function reencode(part: string, change: (json: Record<string, unknown>) => void) {
  const json = JSON.parse(Buffer.from(part, "base64url").toString("utf8"));
  change(json);
  return Buffer.from(JSON.stringify(json)).toString("base64url");
}

describe("guest token", () => {
  it("round-trips", () => {
    const { token, guestId } = issueGuestToken(SECRET, NOW);
    expect(verifyGuestToken(token, SECRET, NOW)).toEqual({ guestId });
  });

  it("issues a different guest id each time", () => {
    expect(issueGuestToken(SECRET, NOW).guestId).not.toBe(issueGuestToken(SECRET, NOW).guestId);
  });

  it("rejects a tampered payload", () => {
    const [payload, signature] = issueGuestToken(SECRET, NOW).token.split(".") as [string, string];
    const forged = reencode(payload, (j) => (j.guestId = crypto.randomUUID()));
    expect(verifyGuestToken(`${forged}.${signature}`, SECRET, NOW)).toBeNull();
  });

  it("rejects a tampered signature", () => {
    const [payload, signature] = issueGuestToken(SECRET, NOW).token.split(".") as [string, string];
    const flipped = (signature[0] === "A" ? "B" : "A") + signature.slice(1);
    expect(verifyGuestToken(`${payload}.${flipped}`, SECRET, NOW)).toBeNull();
  });

  it("rejects a token signed with another secret", () => {
    const { token } = issueGuestToken("another-secret-another-secret-123456", NOW);
    expect(verifyGuestToken(token, SECRET, NOW)).toBeNull();
  });

  it.each(["", "abc", "a.b.c", ".", "a.", ".b", "!!!.???", "e30.e30"])(
    "rejects malformed string %j",
    (bad) => {
      expect(verifyGuestToken(bad, SECRET, NOW)).toBeNull();
    },
  );

  it.each([undefined, null, 5, {}, []])("rejects non-string %j", (bad) => {
    expect(verifyGuestToken(bad, SECRET, NOW)).toBeNull();
  });

  it("accepts a token exactly at the maximum age and rejects one just past it", () => {
    const { token } = issueGuestToken(SECRET, NOW);
    const limit = GUEST_TOKEN_MAX_AGE_DAYS * DAY;
    expect(verifyGuestToken(token, SECRET, NOW + limit)).not.toBeNull();
    expect(verifyGuestToken(token, SECRET, NOW + limit + 1)).toBeNull();
  });

  it("rejects a token issued in the future", () => {
    const { token } = issueGuestToken(SECRET, NOW);
    expect(verifyGuestToken(token, SECRET, NOW - 1)).toBeNull();
  });
});
