import { PROFILE_PATH, profileResponseSchema, type Profile } from "@church/shared";
import { useProfileStore } from "../stores/profileStore";
import { request } from "./api";
import { authSession } from "./authSession";
import { getStoredToken } from "./guestToken";

/** The creator waits for an account's profile, so a silent server must not hold it for long. */
const PROFILE_TIMEOUT_MS = 5000;

/** A device that has never played has no token, and nothing to ask about. */
const NEVER_PLAYED: Profile = {
  displayName: null,
  avatar: null,
  unlockedItems: [],
  isAccount: false,
  streak: 0,
  badges: [],
};

export async function requestProfile(token: string): Promise<Profile> {
  const { data } = await request(PROFILE_PATH, profileResponseSchema, {
    headers: { authorization: `Bearer ${token}` },
  });
  return data;
}

interface Deps {
  accountToken?: () => Promise<string | null>;
  guestToken?: () => string | null;
  request?: (token: string) => Promise<Profile>;
  timeoutMs?: number;
}

// Only the newest request may answer.
let latest = 0;

/**
 * Reads the caller's own profile into the store (Spec 50). Never throws, never makes a guest token:
 * a failure is `unavailable` and play goes on.
 */
export async function refreshProfile({
  accountToken = authSession.freshAccountToken,
  guestToken = getStoredToken,
  request: ask = requestProfile,
  timeoutMs = PROFILE_TIMEOUT_MS,
}: Deps = {}): Promise<void> {
  const mine = ++latest;
  useProfileStore.setState({ status: "loading", profile: undefined });
  // A reset (sign-out) also makes this request stale.
  const stale = () => mine !== latest || useProfileStore.getState().status !== "loading";

  const load = async () => {
    const token = (await accountToken()) ?? guestToken();
    return token === null ? NEVER_PLAYED : ask(token);
  };
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error("timeout")), timeoutMs);
  });
  try {
    const profile = await Promise.race([load(), timeout]);
    if (!stale()) useProfileStore.setState({ status: "ready", profile });
  } catch (error) {
    console.warn("profile not loaded", error);
    if (!stale()) useProfileStore.setState({ status: "unavailable" });
  } finally {
    clearTimeout(timer);
  }
}
