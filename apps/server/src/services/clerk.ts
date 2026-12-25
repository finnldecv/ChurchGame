import { verifyToken } from "@clerk/backend";
import type { VerifyAccountToken } from "./identity";

/**
 * Verifies Clerk session tokens, or undefined when no secret key is set (accounts are then off).
 * The token and the reason for a refusal are never logged beyond the error class.
 */
export function createClerkVerifier(
  secretKey: string | undefined,
  authorizedParties: string[],
): VerifyAccountToken | undefined {
  if (!secretKey) return undefined;
  return async (token) => {
    try {
      const claims = await verifyToken(token, { secretKey, authorizedParties });
      return claims.sub || null;
    } catch (error) {
      console.info(`session token refused (${error instanceof Error ? error.name : "error"})`);
      return null;
    }
  };
}
