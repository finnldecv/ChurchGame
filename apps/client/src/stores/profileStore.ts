import { create } from "zustand";
import type { Profile } from "@church/shared";

/** `unavailable`: the server could not be asked, or had no database. */
export type ProfileStatus = "idle" | "loading" | "ready" | "unavailable";

interface ProfileState {
  status: ProfileStatus;
  /** Set while `ready`. Written only by `net/profileApi`. */
  profile?: Profile;
  reset: () => void;
}

const INITIAL = { status: "idle", profile: undefined } as const;

export const useProfileStore = create<ProfileState>((set) => ({
  ...INITIAL,
  reset: () => set(INITIAL),
}));
