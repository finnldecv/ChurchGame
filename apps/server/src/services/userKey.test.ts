import { describe, expect, it } from "vitest";
import { userKeySchema } from "@church/shared";
import { deriveUserKey } from "./userKey";

const SECRET = "s".repeat(32);
const GUEST = "6f0c9a52-0f4e-4d2b-9a57-3a1d5c8e7b10";

describe("deriveUserKey", () => {
  it("is deterministic and 22 url-safe characters", () => {
    const key = deriveUserKey(GUEST, SECRET);
    expect(key).toBe(deriveUserKey(GUEST, SECRET));
    expect(userKeySchema.safeParse(key).success).toBe(true);
  });

  it("differs per guest and when the secret changes", () => {
    const key = deriveUserKey(GUEST, SECRET);
    expect(deriveUserKey("0f0c9a52-0f4e-4d2b-9a57-3a1d5c8e7b10", SECRET)).not.toBe(key);
    expect(deriveUserKey(GUEST, "t".repeat(32))).not.toBe(key);
  });

  it("does not contain the guest id", () => {
    const key = deriveUserKey(GUEST, SECRET);
    expect(key).not.toContain(GUEST);
    expect(key).not.toContain(GUEST.slice(0, 8));
  });
});
