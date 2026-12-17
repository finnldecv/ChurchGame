import { z } from "zod";

export const DISPLAY_NAME_MIN = 2;
export const DISPLAY_NAME_MAX = 20;

/** Trims and collapses runs of whitespace into one space. */
export function normalizeDisplayName(raw: string): string {
  return raw.normalize("NFC").replace(/\s+/g, " ").trim();
}

// Unicode letters and combining marks (Vietnamese), digits, space - _ ' .
const ALLOWED = /^[\p{L}\p{M}\p{Nd} \-_'.]+$/u;

// TODO(phase-3): add the profanity filter when the moderation service lands.
export const displayNameSchema = z
  .string()
  .transform(normalizeDisplayName)
  .pipe(
    z
      .string()
      .min(DISPLAY_NAME_MIN)
      .max(DISPLAY_NAME_MAX)
      .regex(ALLOWED, "Only letters, digits, spaces and - _ ' . are allowed"),
  );
