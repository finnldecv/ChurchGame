import type { ReportFailure, ReportReason } from "@church/shared";

/** What the player reads for each reason. */
export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
  harassment: "Harassment or bullying",
  inappropriate_language: "Inappropriate language",
  spam: "Spam",
  inappropriate_name: "Inappropriate name",
  other: "Something else",
};

/** One fixed friendly message per failure. "duplicate" is not an error, so it reads kindly. */
export const REPORT_FAILURE_MESSAGES: Record<ReportFailure, string> = {
  unavailable: "Reports can't be sent right now. Please try again later.",
  not_found: "That person has left, so the report can't be sent.",
  self: "You can't report yourself.",
  rate_limited: "You've sent several reports recently. Please try again in a few minutes.",
  duplicate: "You already reported this person. Thank you, we'll take a look.",
};

export const REPORT_SUCCESS_MESSAGE = "Thanks. Your report was sent.";
