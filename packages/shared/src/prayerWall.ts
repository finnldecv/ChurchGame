import { z } from "zod";
import { collapseWhitespace } from "./candles";

// The prayer wall (Spec 26). REST, not a room message: the wall needs no room state.

export const PRAYER_REQUESTS_PATH = "/api/prayer-requests";

/** `POST` here to say "I prayed for this". */
export function prayerPrayPath(id: string): string {
  return `${PRAYER_REQUESTS_PATH}/${id}/pray`;
}

/** `DELETE` here to remove your own request. */
export function prayerRequestPath(id: string): string {
  return `${PRAYER_REQUESTS_PATH}/${id}`;
}

/** Request text length in code points, after trimming and collapsing whitespace. */
export const PRAYER_REQUEST_MIN_LENGTH = 3;
export const PRAYER_REQUEST_MAX_LENGTH = 300;
/** Posts one guest may make per window. Counted in the database, so a restart does not reset it. */
export const PRAYER_POSTS_PER_GUEST = 3;
export const PRAYER_POST_WINDOW_HOURS = 24;
export const PRAYER_POST_WINDOW_MS = PRAYER_POST_WINDOW_HOURS * 60 * 60 * 1000;
/** Shortest wait between two posts by one guest, in seconds. */
export const PRAYER_POST_INTERVAL_SECONDS = 10;
/** Writes (post, pray, delete) per minute per IP address, over all write routes. */
export const PRAYER_WRITES_PER_MINUTE_PER_IP = 30;
/** Pray and delete: sustained per second and burst, per guest. */
export const PRAYER_ACTIONS_PER_SECOND = 1;
export const PRAYER_ACTIONS_BURST = 5;
export const PRAYER_PAGE_SIZE = 20;
/** Longest opaque cursor accepted. */
export const PRAYER_CURSOR_MAX_LENGTH = 200;

/** `rejected` exists for Phase 7; nothing sets it yet. */
export const PRAYER_REQUEST_STATUSES = ["pending", "approved", "rejected"] as const;
export type PrayerRequestStatus = (typeof PRAYER_REQUEST_STATUSES)[number];

/** Length in code points, so an emoji counts once. */
export function prayerTextLength(text: string): number {
  return [...text].length;
}

/**
 * Client → server: a new request. The text is trimmed and its whitespace collapsed here; the
 * server filters it before storing. Unknown fields are refused.
 */
export const postPrayerRequestSchema = z
  .object({
    text: z
      .string()
      .max(PRAYER_REQUEST_MAX_LENGTH * 4)
      .transform(collapseWhitespace)
      .refine(
        (text) => {
          const length = prayerTextLength(text);
          return length >= PRAYER_REQUEST_MIN_LENGTH && length <= PRAYER_REQUEST_MAX_LENGTH;
        },
        { message: "Text length is out of range" },
      ),
  })
  .strict();

export type PostPrayerRequest = z.output<typeof postPrayerRequestSchema>;

/** Query of `GET /api/prayer-requests`. The cursor is opaque: pass back what the server sent. */
export const listPrayerRequestsQuerySchema = z
  .object({
    cursor: z.string().min(1).max(PRAYER_CURSOR_MAX_LENGTH).optional(),
    limit: z.coerce.number().int().min(1).max(PRAYER_PAGE_SIZE).optional(),
  })
  .strict();

export type ListPrayerRequestsQuery = z.output<typeof listPrayerRequestsQuerySchema>;

/** The `:id` of a route. */
export const prayerRequestIdSchema = z.uuid();

/**
 * One request as a viewer sees it. There is no author name or id. `status` is present only on
 * the viewer's own items.
 */
export const prayerRequestItemSchema = z.object({
  id: z.string().min(1),
  text: z.string(),
  /** ISO 8601, UTC. */
  createdAt: z.string(),
  prayedCount: z.number().int().min(0),
  prayedByMe: z.boolean(),
  mine: z.boolean(),
  status: z.enum(PRAYER_REQUEST_STATUSES).optional(),
});

export type PrayerRequestItem = z.infer<typeof prayerRequestItemSchema>;

export const listPrayerRequestsResponseSchema = z.object({
  data: z.object({
    items: z.array(prayerRequestItemSchema).max(PRAYER_PAGE_SIZE),
    /** Pass as `cursor` for the next page, or null at the end. */
    nextCursor: z.string().max(PRAYER_CURSOR_MAX_LENGTH).nullable(),
  }),
});

export const postPrayerRequestResponseSchema = z.object({ data: prayerRequestItemSchema });

export const prayResponseSchema = z.object({
  data: z.object({
    prayedCount: z.number().int().min(0),
    /** False when this guest had already prayed for it: nothing changed. */
    added: z.boolean(),
  }),
});

export const deletePrayerRequestResponseSchema = z.object({
  data: z.object({ deleted: z.literal(true) }),
});

export type ListPrayerRequestsResponse = z.infer<typeof listPrayerRequestsResponseSchema>;
export type PrayResponse = z.infer<typeof prayResponseSchema>;
