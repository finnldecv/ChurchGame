import { randomUUID } from "node:crypto";
import {
  PRAYER_ACTIONS_BURST,
  PRAYER_ACTIONS_PER_SECOND,
  PRAYER_PAGE_SIZE,
  PRAYER_POSTS_PER_GUEST,
  PRAYER_POST_INTERVAL_SECONDS,
  PRAYER_POST_WINDOW_MS,
  PRAYER_REQUEST_MAX_LENGTH,
  collapseWhitespace,
  type PrayerRequestItem,
  type PrayerRequestStatus,
} from "@church/shared";
import type { FilterText } from "./moderation/textFilter";
import type { PrayerCursor, PrayerStore, StoredPrayerRequest } from "./prayerStore";
import { createRateLimiter, type RateLimiter } from "./rateLimiter";

/** Why the service refused. The routes turn each into one HTTP status and one fixed message. */
export type PrayerFailure =
  | "too_soon"
  | "daily_limit"
  | "too_fast"
  | "not_found"
  | "own_request"
  | "bad_cursor"
  | "unavailable";

export type PrayerOutcome<T> = { ok: true; value: T } | { ok: false; reason: PrayerFailure };

export interface PrayerPage {
  items: PrayerRequestItem[];
  nextCursor: string | null;
}

export interface PrayerService {
  /** Filters, then stores. A flagged text is stored masked and `pending`; nothing is refused for it. */
  post(request: { guestId: string; text: string }): Promise<PrayerOutcome<PrayerRequestItem>>;
  list(request: {
    guestId: string;
    cursor?: string;
    limit?: number;
  }): Promise<PrayerOutcome<PrayerPage>>;
  pray(request: {
    guestId: string;
    requestId: string;
  }): Promise<PrayerOutcome<{ prayedCount: number; added: boolean }>>;
  delete(request: { guestId: string; requestId: string }): Promise<PrayerOutcome<true>>;
}

interface Options {
  store: PrayerStore;
  /** The word filter. Applied before the store ever sees the text. */
  filterText: FilterText;
  /** Makes the guest's user row before a row refers to it (Spec 49). */
  ensureUser: (guestId: string) => Promise<void>;
  /** Clock in ms. Injected so tests control time. */
  now?: () => number;
}

const fail = (reason: PrayerFailure): { ok: false; reason: PrayerFailure } => ({
  ok: false,
  reason,
});

/** An opaque cursor: base64url of `createdAt` and `id`. */
export function encodeCursor(cursor: PrayerCursor): string {
  return Buffer.from(JSON.stringify([cursor.createdAt, cursor.id])).toString("base64url");
}

/** Returns null for anything that is not a cursor this service made. Never throws. */
export function decodeCursor(value: string): PrayerCursor | null {
  try {
    const parsed: unknown = JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
    if (!Array.isArray(parsed) || parsed.length !== 2) return null;
    const [createdAt, id] = parsed as [unknown, unknown];
    if (typeof createdAt !== "number" || !Number.isFinite(createdAt)) return null;
    if (typeof id !== "string" || id.length === 0 || id.length > 64) return null;
    return { createdAt, id };
  } catch {
    return null;
  }
}

function toItem(
  request: StoredPrayerRequest,
  prayedByMe: boolean,
  viewer: string,
): PrayerRequestItem {
  const mine = request.authorGuestId === viewer;
  const item: PrayerRequestItem = {
    id: request.id,
    text: request.text,
    createdAt: new Date(request.createdAt).toISOString(),
    prayedCount: request.prayedCount,
    prayedByMe,
    mine,
  };
  // The author's guest id never leaves the server, and the status only goes to the author.
  if (mine) item.status = request.status;
  return item;
}

/**
 * The prayer wall rules (Spec 26): moderation at post time, who sees what, the per-guest limits,
 * pray once, delete your own. Logs hold ids and reasons only, never request text.
 */
export function createPrayerService({
  store,
  filterText,
  ensureUser,
  now = Date.now,
}: Options): PrayerService {
  // Per guest, in memory: one post per interval, and a burst allowance for pray and delete.
  const postInterval: RateLimiter = createRateLimiter({
    limitPerSecond: 1 / PRAYER_POST_INTERVAL_SECONDS,
    burst: 1,
    now,
  });
  const actions: RateLimiter = createRateLimiter({
    limitPerSecond: PRAYER_ACTIONS_PER_SECOND,
    burst: PRAYER_ACTIONS_BURST,
    now,
  });

  function storeFailed(action: string, error: unknown) {
    console.error(`prayer ${action} failed (${error instanceof Error ? error.name : "error"})`);
    return fail("unavailable");
  }

  return {
    async post({ guestId, text }) {
      if (!store.available()) return fail("unavailable");
      // Spent before any await, so two posts at once cannot both pass.
      if (!postInterval.allow(guestId)) return fail("too_soon");
      try {
        const t = now();
        if (
          (await store.countSince(guestId, t - PRAYER_POST_WINDOW_MS)) >= PRAYER_POSTS_PER_GUEST
        ) {
          return fail("daily_limit");
        }
        // Moderation before storage (invariant 2): the stored and returned text is the masked one.
        const filtered = filterText(collapseWhitespace(text));
        const status: PrayerRequestStatus = filtered.flagged ? "pending" : "approved";
        const row: StoredPrayerRequest = {
          id: randomUUID(),
          authorGuestId: guestId,
          text: [...filtered.text].slice(0, PRAYER_REQUEST_MAX_LENGTH).join(""),
          status,
          prayedCount: 0,
          createdAt: t,
        };
        await ensureUser(guestId);
        await store.create(row);
        console.info(`prayer request posted (${row.id}, ${status})`);
        return { ok: true, value: toItem(row, false, guestId) };
      } catch (error) {
        return storeFailed("post", error);
      }
    },

    async list({ guestId, cursor, limit }) {
      if (!store.available()) return fail("unavailable");
      let after: PrayerCursor | undefined;
      if (cursor !== undefined) {
        const decoded = decodeCursor(cursor);
        if (!decoded) return fail("bad_cursor");
        after = decoded;
      }
      const size = Math.min(Math.max(1, limit ?? PRAYER_PAGE_SIZE), PRAYER_PAGE_SIZE);
      try {
        // One extra row tells whether there is a next page.
        const rows = await store.list({ viewerGuestId: guestId, after, limit: size + 1 });
        const page = rows.slice(0, size);
        const last = page[page.length - 1];
        const nextCursor =
          rows.length > size && last
            ? encodeCursor({ createdAt: last.request.createdAt, id: last.request.id })
            : null;
        return {
          ok: true,
          value: {
            items: page.map((entry) => toItem(entry.request, entry.prayedByMe, guestId)),
            nextCursor,
          },
        };
      } catch (error) {
        return storeFailed("list", error);
      }
    },

    async pray({ guestId, requestId }) {
      if (!store.available()) return fail("unavailable");
      if (!actions.allow(guestId)) return fail("too_fast");
      try {
        const request = await store.get(requestId);
        if (!request) return fail("not_found");
        if (request.authorGuestId === guestId) return fail("own_request");
        // Held, rejected and unknown requests look the same: they are not there.
        if (request.status !== "approved") return fail("not_found");
        await ensureUser(guestId);
        const result = await store.addAck(requestId, guestId);
        if (!result) return fail("not_found");
        return { ok: true, value: result };
      } catch (error) {
        return storeFailed("pray", error);
      }
    },

    async delete({ guestId, requestId }) {
      if (!store.available()) return fail("unavailable");
      if (!actions.allow(guestId)) return fail("too_fast");
      try {
        // Only the author's row matches, so another guest learns nothing about its existence.
        const removed = await store.delete(requestId, guestId);
        return removed ? { ok: true, value: true } : fail("not_found");
      } catch (error) {
        return storeFailed("delete", error);
      }
    },
  };
}
