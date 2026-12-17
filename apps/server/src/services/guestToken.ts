import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { GUEST_TOKEN_MAX_AGE_DAYS } from "@church/shared";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

const payloadSchema = z.object({
  guestId: z.uuid(),
  issuedAt: z.number().finite(),
});

function sign(payloadPart: string, secret: string): Buffer {
  return createHmac("sha256", secret).update(payloadPart).digest();
}

/** Token is `base64url(payload).base64url(hmac)`. Signed, not encrypted. */
export function issueGuestToken(secret: string, now: number = Date.now()) {
  const guestId = randomUUID();
  const payloadPart = Buffer.from(JSON.stringify({ guestId, issuedAt: now })).toString("base64url");
  const signaturePart = sign(payloadPart, secret).toString("base64url");
  return { token: `${payloadPart}.${signaturePart}`, guestId };
}

/** Returns the guest id, or null for anything malformed, forged or too old. Never throws. */
export function verifyGuestToken(
  token: unknown,
  secret: string,
  now: number = Date.now(),
): { guestId: string } | null {
  if (typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payloadPart, signaturePart] = parts as [string, string];

  const given = Buffer.from(signaturePart, "base64url");
  const expected = sign(payloadPart, secret);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;

  let json: unknown;
  try {
    json = JSON.parse(Buffer.from(payloadPart, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  const payload = payloadSchema.safeParse(json);
  if (!payload.success) return null;

  const age = now - payload.data.issuedAt;
  if (age < 0 || age > GUEST_TOKEN_MAX_AGE_DAYS * MS_PER_DAY) return null;
  return { guestId: payload.data.guestId };
}
