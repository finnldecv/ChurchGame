import { describe, expect, it } from "vitest";
import { API_ERROR_CODE } from "./api";
import {
  PRAYER_PAGE_SIZE,
  PRAYER_REQUEST_MAX_LENGTH,
  PRAYER_REQUEST_MIN_LENGTH,
  PRAYER_REQUEST_STATUSES,
  PRAYER_REQUESTS_PATH,
  listPrayerRequestsQuerySchema,
  listPrayerRequestsResponseSchema,
  postPrayerRequestSchema,
  prayResponseSchema,
  prayerPrayPath,
  prayerRequestItemSchema,
  prayerRequestPath,
} from "./prayerWall";

const item = {
  id: "7b0e6b1e-2f51-4a0c-9f58-0b9f6c9d2a11",
  text: "For my family",
  createdAt: "2026-12-18T10:00:00.000Z",
  prayedCount: 2,
  prayedByMe: false,
  mine: false,
};

describe("postPrayerRequestSchema", () => {
  it("accepts a valid request and trims it", () => {
    expect(postPrayerRequestSchema.parse({ text: "  Please pray for peace  " })).toEqual({
      text: "Please pray for peace",
    });
  });

  it("collapses runs of whitespace and line breaks", () => {
    expect(postPrayerRequestSchema.parse({ text: "a   b\n\n c" }).text).toBe("a b c");
  });

  it("refuses text that is too short, also after trimming", () => {
    expect(postPrayerRequestSchema.safeParse({ text: "ab" }).success).toBe(false);
    expect(postPrayerRequestSchema.safeParse({ text: "  a  b  " }).success).toBe(true);
    expect(postPrayerRequestSchema.safeParse({ text: "   ab   " }).success).toBe(false);
    expect("a".repeat(PRAYER_REQUEST_MIN_LENGTH)).toHaveLength(3);
    expect(postPrayerRequestSchema.safeParse({ text: "abc" }).success).toBe(true);
  });

  it("refuses whitespace only", () => {
    expect(postPrayerRequestSchema.safeParse({ text: " \n\t  " }).success).toBe(false);
  });

  it("refuses text that is too long and allows exactly the maximum", () => {
    expect(
      postPrayerRequestSchema.safeParse({ text: "a".repeat(PRAYER_REQUEST_MAX_LENGTH) }).success,
    ).toBe(true);
    expect(
      postPrayerRequestSchema.safeParse({ text: "a".repeat(PRAYER_REQUEST_MAX_LENGTH + 1) })
        .success,
    ).toBe(false);
  });

  it("counts code points, so an emoji is one character", () => {
    const text = "🙏".repeat(PRAYER_REQUEST_MAX_LENGTH);
    expect(postPrayerRequestSchema.safeParse({ text }).success).toBe(true);
    expect(postPrayerRequestSchema.safeParse({ text: `${text}🙏` }).success).toBe(false);
  });

  it("refuses extra fields and a missing or non-string text", () => {
    expect(postPrayerRequestSchema.safeParse({ text: "abc", status: "approved" }).success).toBe(
      false,
    );
    expect(postPrayerRequestSchema.safeParse({}).success).toBe(false);
    expect(postPrayerRequestSchema.safeParse({ text: 5 }).success).toBe(false);
    expect(postPrayerRequestSchema.safeParse(undefined).success).toBe(false);
  });
});

describe("listPrayerRequestsQuerySchema", () => {
  it("accepts nothing, a cursor and a limit given as a string", () => {
    expect(listPrayerRequestsQuerySchema.parse({})).toEqual({});
    expect(listPrayerRequestsQuerySchema.parse({ cursor: "abc", limit: "5" })).toEqual({
      cursor: "abc",
      limit: 5,
    });
  });

  it("refuses a limit above the page size, zero, and unknown fields", () => {
    expect(listPrayerRequestsQuerySchema.safeParse({ limit: PRAYER_PAGE_SIZE + 1 }).success).toBe(
      false,
    );
    expect(listPrayerRequestsQuerySchema.safeParse({ limit: "0" }).success).toBe(false);
    expect(listPrayerRequestsQuerySchema.safeParse({ page: "2" }).success).toBe(false);
  });
});

describe("prayerRequestItemSchema and responses", () => {
  it("allows status as an optional field and only the known values", () => {
    expect(prayerRequestItemSchema.safeParse(item).success).toBe(true);
    for (const status of PRAYER_REQUEST_STATUSES) {
      expect(prayerRequestItemSchema.safeParse({ ...item, mine: true, status }).success).toBe(true);
    }
    expect(prayerRequestItemSchema.safeParse({ ...item, status: "deleted" }).success).toBe(false);
  });

  it("refuses an item with a negative count or a wrong type", () => {
    expect(prayerRequestItemSchema.safeParse({ ...item, prayedCount: -1 }).success).toBe(false);
    expect(prayerRequestItemSchema.safeParse({ ...item, mine: "yes" }).success).toBe(false);
  });

  it("parses a list response and caps the page", () => {
    expect(
      listPrayerRequestsResponseSchema.safeParse({ data: { items: [item], nextCursor: null } })
        .success,
    ).toBe(true);
    const tooMany = Array.from({ length: PRAYER_PAGE_SIZE + 1 }, () => item);
    expect(
      listPrayerRequestsResponseSchema.safeParse({ data: { items: tooMany, nextCursor: null } })
        .success,
    ).toBe(false);
  });

  it("parses a pray response", () => {
    expect(prayResponseSchema.parse({ data: { prayedCount: 1, added: true } }).data.added).toBe(
      true,
    );
    expect(prayResponseSchema.safeParse({ data: { prayedCount: 1 } }).success).toBe(false);
  });
});

describe("paths and error codes", () => {
  it("builds the paths", () => {
    expect(PRAYER_REQUESTS_PATH).toBe("/api/prayer-requests");
    expect(prayerPrayPath("abc")).toBe("/api/prayer-requests/abc/pray");
    expect(prayerRequestPath("abc")).toBe("/api/prayer-requests/abc");
  });

  it("has the agreed error codes", () => {
    expect(API_ERROR_CODE).toMatchObject({
      unauthorized: "UNAUTHORIZED",
      validationError: "VALIDATION_ERROR",
      rateLimited: "RATE_LIMITED",
      notFound: "NOT_FOUND",
      ownRequest: "OWN_REQUEST",
      unavailable: "UNAVAILABLE",
    });
  });
});
