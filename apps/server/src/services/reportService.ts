import {
  REPORT_DUPLICATE_WINDOW_SECONDS,
  REPORT_EXCERPT_MESSAGES,
  REPORT_EXCERPT_WINDOW_SECONDS,
  REPORT_LIMIT_COUNT,
  REPORT_LIMIT_WINDOW_SECONDS,
  type ReportExcerptEntry,
  type ReportFailure,
  type ReportReason,
} from "@church/shared";
import type { ChatHistory } from "./chatHistory";
import type { ReportStore } from "./reportStore";

export interface ReportRequest {
  reporter: { guestId: string; sessionId: string };
  /** The reported player as the server knows them, or null when the id matched nobody. */
  target: { guestId: string; userKey: string; name: string } | null;
  reason: ReportReason;
  roomId: string;
  hall: number;
  history: ChatHistory;
}

export type ReportOutcome = { ok: true } | { ok: false; reason: ReportFailure };

export interface ReportService {
  report(request: ReportRequest): Promise<ReportOutcome>;
}

interface Options {
  store: ReportStore;
  /** Makes the guest's user row before a row refers to it (Spec 49). */
  ensureUser: (guestId: string) => Promise<void>;
  /** Clock in ms. Injected so tests control time. */
  now?: () => number;
}

interface Filed {
  targetGuestId: string;
  at: number;
}

// Past this many reporters the table is swept of expired entries.
const SWEEP_ABOVE = 500;

/**
 * Builds the record and writes it through a `ReportStore`. It also enforces the per-guest rules
 * that must hold across tabs and rejoins: reporting yourself, the same player again within
 * ten minutes, and three reports per ten minutes. Only reports that were stored count. Logs
 * session ids and reasons, never names or text.
 */
export function createReportService({ store, ensureUser, now = Date.now }: Options): ReportService {
  const filed = new Map<string, Filed[]>();

  function recentFor(guestId: string, t: number): Filed[] {
    const horizon =
      t - Math.max(REPORT_LIMIT_WINDOW_SECONDS, REPORT_DUPLICATE_WINDOW_SECONDS) * 1000;
    const kept = (filed.get(guestId) ?? []).filter((item) => item.at > horizon);
    if (kept.length > 0) filed.set(guestId, kept);
    else filed.delete(guestId);
    return kept;
  }

  function sweep(t: number) {
    if (filed.size <= SWEEP_ABOVE) return;
    for (const guestId of [...filed.keys()]) recentFor(guestId, t);
  }

  function excerptFor(history: ChatHistory, targetKey: string, t: number): ReportExcerptEntry[] {
    return history
      .recent({
        count: REPORT_EXCERPT_MESSAGES,
        windowMs: REPORT_EXCERPT_WINDOW_SECONDS * 1000,
        now: t,
      })
      .reverse()
      .map((entry) => ({
        name: entry.name,
        text: entry.text,
        at: entry.at,
        // By userKey, so a target who rejoined with a new session id is still flagged.
        isTarget: entry.senderKey === targetKey,
      }));
  }

  return {
    async report({ reporter, target, reason, roomId, hall, history }) {
      if (!target) return { ok: false, reason: "not_found" };
      if (target.guestId === reporter.guestId) return { ok: false, reason: "self" };
      if (!store.available()) return { ok: false, reason: "unavailable" };

      const t = now();
      sweep(t);
      const recent = recentFor(reporter.guestId, t);
      const duplicateSince = t - REPORT_DUPLICATE_WINDOW_SECONDS * 1000;
      if (
        recent.some((item) => item.targetGuestId === target.guestId && item.at > duplicateSince)
      ) {
        return { ok: false, reason: "duplicate" };
      }
      const limitSince = t - REPORT_LIMIT_WINDOW_SECONDS * 1000;
      if (recent.filter((item) => item.at > limitSince).length >= REPORT_LIMIT_COUNT) {
        return { ok: false, reason: "rate_limited" };
      }

      // Claim the slot before the write, so two reports sent together cannot both pass.
      const claim: Filed = { targetGuestId: target.guestId, at: t };
      filed.set(reporter.guestId, [...recent, claim]);
      try {
        // Both ids are foreign keys, and either may not have a row yet.
        await ensureUser(reporter.guestId);
        await ensureUser(target.guestId);
        await store.create({
          reporterGuestId: reporter.guestId,
          targetGuestId: target.guestId,
          targetName: target.name,
          reason,
          chatExcerpt: excerptFor(history, target.userKey, t),
          roomId,
          hall,
        });
      } catch (error) {
        const list = (filed.get(reporter.guestId) ?? []).filter((item) => item !== claim);
        if (list.length > 0) filed.set(reporter.guestId, list);
        else filed.delete(reporter.guestId);
        // The error class and the session id only: the message could hold row data.
        console.error(
          `report not stored (${error instanceof Error ? error.name : "error"}) ${reporter.sessionId}`,
        );
        return { ok: false, reason: "unavailable" };
      }
      console.info(`report stored (${reason}) from ${reporter.sessionId}`);
      return { ok: true };
    },
  };
}
