import type { ReportReason } from "@church/shared";

// The only code that sends a report (invariant 5). `connection.ts` points it at the joined room;
// the report modal calls `sendReport`. The payload is a session id and a reason, nothing else.

let active: ((targetId: string, reason: ReportReason) => void) | undefined;

export function setReportSend(
  send: ((targetId: string, reason: ReportReason) => void) | undefined,
): void {
  active = send;
}

/** Sends a report. False (nothing sent) when not joined. */
export function sendReport(targetId: string, reason: ReportReason): boolean {
  if (!active) return false;
  active(targetId, reason);
  return true;
}
