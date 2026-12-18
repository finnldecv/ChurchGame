import { describe, expect, it } from "vitest";
import { API_ERROR_CODE } from "@church/shared";
import { ApiError } from "../../net/api";
import {
  PRAYER_ERROR_MESSAGES,
  PRAYER_GENERIC_MESSAGE,
  PRAYER_NETWORK_MESSAGE,
  ageLabel,
  prayedLabel,
  prayerErrorMessage,
} from "./prayerText";

describe("prayerErrorMessage", () => {
  it("has one fixed line for every error code", () => {
    for (const code of Object.values(API_ERROR_CODE)) {
      expect(PRAYER_ERROR_MESSAGES[code]).toBeTruthy();
      expect(prayerErrorMessage(new ApiError(code, "server words", 400))).toBe(
        PRAYER_ERROR_MESSAGES[code],
      );
    }
  });

  it("never shows the server's own message", () => {
    const text = prayerErrorMessage(new ApiError("RATE_LIMITED", "SECRET SERVER TEXT", 429));
    expect(text).not.toContain("SECRET");
  });

  it("gives the slow-down line for a rate limit and the unavailable line for no database", () => {
    expect(prayerErrorMessage(new ApiError("RATE_LIMITED", "", 429))).toMatch(
      /too often|slow down/i,
    );
    expect(prayerErrorMessage(new ApiError("UNAVAILABLE", "", 503))).toMatch(/isn't available/);
  });

  it("gives the network line for a failed fetch", () => {
    expect(prayerErrorMessage(new TypeError("Failed to fetch"))).toBe(PRAYER_NETWORK_MESSAGE);
  });

  it("falls back for an unknown code, a bad response and anything else", () => {
    expect(prayerErrorMessage(new ApiError("UNKNOWN", "x", 500))).toBe(PRAYER_GENERIC_MESSAGE);
    expect(prayerErrorMessage(new ApiError("BAD_RESPONSE", "x", 200))).toBe(PRAYER_GENERIC_MESSAGE);
    expect(prayerErrorMessage("boom")).toBe(PRAYER_GENERIC_MESSAGE);
  });
});

describe("labels", () => {
  it("formats the count", () => {
    expect(prayedLabel(0)).toBe("0 prayed");
    expect(prayedLabel(12)).toBe("12 prayed");
  });

  it("formats the age", () => {
    const now = Date.UTC(2026, 11, 18, 12, 0, 0);
    const ago = (ms: number) => new Date(now - ms).toISOString();
    expect(ageLabel(ago(10_000), now)).toBe("Just now");
    expect(ageLabel(ago(60_000), now)).toBe("1 minute ago");
    expect(ageLabel(ago(5 * 60_000), now)).toBe("5 minutes ago");
    expect(ageLabel(ago(3 * 3_600_000), now)).toBe("3 hours ago");
    expect(ageLabel(ago(2 * 86_400_000), now)).toBe("2 days ago");
    expect(ageLabel("not a date", now)).toBe("");
  });
});
