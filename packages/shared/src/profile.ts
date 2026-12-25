import { z } from "zod";
import {
  DEFAULT_AVATAR,
  isBodyPresetId,
  isOutfitColorId,
  isOutfitStyleId,
  type Avatar,
} from "./avatar";

/** `GET`, bearer (guest or session token): the caller's own profile (Spec 50). */
export const PROFILE_PATH = "/api/profile";

const storedAvatarSchema = z.object({
  bodyPreset: z.string(),
  outfitColor: z.string(),
  outfitStyle: z.string(),
});

/**
 * A stored or received look, read field by field: an id that no longer exists falls back to the
 * default without losing the other two (the same rule as the look saved on the device, Spec 21).
 */
export function avatarFromStored(stored: z.infer<typeof storedAvatarSchema>): Avatar {
  const { bodyPreset, outfitColor, outfitStyle } = stored;
  return {
    bodyPreset: isBodyPresetId(bodyPreset) ? bodyPreset : DEFAULT_AVATAR.bodyPreset,
    outfitColor: isOutfitColorId(outfitColor) ? outfitColor : DEFAULT_AVATAR.outfitColor,
    outfitStyle: isOutfitStyleId(outfitStyle) ? outfitStyle : DEFAULT_AVATAR.outfitStyle,
  };
}

/** `displayName` and `avatar` are null before the first join with a database. */
export const profileResponseSchema = z.object({
  data: z.object({
    displayName: z.string().nullable(),
    avatar: storedAvatarSchema.transform(avatarFromStored).nullable(),
    unlockedItems: z.array(z.string()),
    isAccount: z.boolean(),
    /** Days in a row, as of now (UTC). */
    streak: z.number().int().nonnegative(),
    /** Earned badges. Ids are the ones in badges.ts. */
    badges: z.array(z.object({ id: z.string(), earnedAt: z.string() })),
  }),
});

export type Profile = z.output<typeof profileResponseSchema>["data"];
