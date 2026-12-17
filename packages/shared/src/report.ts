import { z } from "zod";

/**
 * Why a player can be reported. Stored as a plain string column, so a new reason needs no
 * database migration. The labels the player reads live in the client.
 */
export const REPORT_REASONS = [
  "harassment",
  "inappropriate_language",
  "spam",
  "inappropriate_name",
  "other",
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number];

export const reportReasonSchema = z.enum(REPORT_REASONS);

/** Why a report was not stored. One fixed client message per reason. */
export const REPORT_FAILURES = [
  "unavailable",
  "not_found",
  "self",
  "rate_limited",
  "duplicate",
] as const;

export type ReportFailure = (typeof REPORT_FAILURES)[number];

/** One chat message in a report's excerpt: the filtered text as players saw it. */
export const reportExcerptEntrySchema = z.object({
  name: z.string(),
  text: z.string(),
  /** Server time, ms since the epoch. */
  at: z.number().finite(),
  /** True when the reported player wrote it. */
  isTarget: z.boolean(),
});

export type ReportExcerptEntry = z.infer<typeof reportExcerptEntrySchema>;
