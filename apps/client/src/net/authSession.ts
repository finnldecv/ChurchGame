import { ACCOUNT_UNAVAILABLE_MESSAGE, API_ERROR_CODE, BANNED_MESSAGE } from "@church/shared";
import { useAuthStore, type AuthStatus } from "../stores/authStore";
import { requestAccountLink } from "./accountApi";
import { ApiError } from "./api";
import { netConfig } from "./config";
import { getStoredToken } from "./guestToken";
import { ACCOUNT_BANNED_TEXT, ACCOUNT_UNAVAILABLE_TEXT, LINK_FAILED_TEXT } from "./joinError";

/** What the lazy sign-in code (`ui/auth/`) offers once it has loaded. */
export interface AuthProvider {
  /** A fresh session token. Never stored. */
  getToken(): Promise<string | null>;
  signOut(): Promise<void>;
  mountSignIn(node: HTMLDivElement): void;
  unmountSignIn(node: HTMLDivElement): void;
}

// Remembers that this device signed in, so the sign-in code is loaded on the next visit. Holds no
// personal data (invariant 9).
const ACCOUNT_FLAG_KEY = "church.account";

// Give up on the sign-in code (blocked, offline) after this long.
const LOAD_TIMEOUT_MS = 15_000;

type FlagStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function defaultStorage(): FlagStorage | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined; // storage blocked (privacy settings)
  }
}

interface Options {
  /** A publishable key is set. */
  configured: boolean;
  storage?: FlagStorage;
  requestLink?: (sessionToken: string, guestToken: string | null) => Promise<void>;
  guestToken?: () => string | null;
  timeoutMs?: number;
}

const unavailable = () => new Error(ACCOUNT_UNAVAILABLE_MESSAGE);
const set = (status: AuthStatus, message?: string) => useAuthStore.setState({ status, message });

export function createAuthSession({
  configured,
  storage = defaultStorage(),
  requestLink = requestAccountLink,
  guestToken = getStoredToken,
  timeoutMs = LOAD_TIMEOUT_MS,
}: Options) {
  let provider: AuthProvider | undefined;
  let signedIn = false;
  // "Play as guest": this visit only. The session is kept.
  let asGuest = false;
  // The player pressed the sign-in button, so a missing session means "show the form".
  let wantsForm = false;
  let loadTimer: ReturnType<typeof setTimeout> | undefined;

  const flagged = () => {
    try {
      return storage?.getItem(ACCOUNT_FLAG_KEY) === "1";
    } catch {
      return false;
    }
  };
  const flag = (on: boolean) => {
    try {
      if (on) storage?.setItem(ACCOUNT_FLAG_KEY, "1");
      else storage?.removeItem(ACCOUNT_FLAG_KEY);
    } catch {
      // Storage blocked: the session only lasts for this visit.
    }
  };

  function load() {
    set("loading");
    useAuthStore.setState({ load: true });
    clearTimeout(loadTimer);
    loadTimer = setTimeout(() => {
      if (useAuthStore.getState().status === "loading") set("failed", ACCOUNT_UNAVAILABLE_TEXT);
    }, timeoutMs);
  }

  /** Attaches the account. Throws the code `joinErrorMessage` maps, and shows it as `failed`. */
  async function link(): Promise<void> {
    set("linking");
    try {
      const token = await provider?.getToken();
      if (!token) throw unavailable();
      await requestLink(token, guestToken());
    } catch (error) {
      const banned = error instanceof ApiError && error.code === API_ERROR_CODE.forbidden;
      console.warn("account link failed", error);
      set("failed", banned ? ACCOUNT_BANNED_TEXT : LINK_FAILED_TEXT);
      throw banned ? new Error(BANNED_MESSAGE) : unavailable();
    }
    wantsForm = false;
    flag(true);
    set("signedIn");
  }

  /** Resolves once nothing is in flight. */
  function settled(): Promise<void> {
    const busy = () => ["loading", "linking"].includes(useAuthStore.getState().status);
    if (!busy()) return Promise.resolve();
    return new Promise((resolve) => {
      const unsubscribe = useAuthStore.subscribe(() => {
        if (busy()) return;
        unsubscribe();
        resolve();
      });
    });
  }

  return {
    /** On app start: loads the sign-in code only if this device has a session. */
    start(): void {
      useAuthStore.setState({ configured });
      if (configured && flagged() && !provider) load();
    },

    setProvider(next: AuthProvider): void {
      provider = next;
      clearTimeout(loadTimer);
    },

    /** The sign-in code could not be fetched. */
    loadFailed(): void {
      clearTimeout(loadTimer);
      set("failed", ACCOUNT_UNAVAILABLE_TEXT);
    },

    /** True once the sign-in code is there. When false, only a page reload can retry. */
    isLoaded: () => provider !== undefined,

    /** The provider loaded, or the session started or ended. */
    async sessionChanged(isSignedIn: boolean): Promise<void> {
      signedIn = isSignedIn;
      if (asGuest) return;
      const { status } = useAuthStore.getState();
      if (signedIn) {
        if (status !== "signedIn" && status !== "linking") await link().catch(() => undefined);
      } else if (wantsForm) {
        set("signingIn");
      } else {
        flag(false);
        set("guest");
      }
    },

    startSignIn(): void {
      asGuest = false;
      wantsForm = true;
      flag(true);
      if (!provider) load();
      else if (signedIn) void link().catch(() => undefined);
      else set("signingIn");
    },

    cancelSignIn(): void {
      wantsForm = false;
      flag(false);
      set("guest");
    },

    async retry(): Promise<void> {
      if (!provider) return;
      if (signedIn) await link().catch(() => undefined);
      else set("signingIn");
    },

    relink: link,

    playAsGuest(): void {
      asGuest = true;
      wantsForm = false;
      set("guest");
    },

    async signOut(): Promise<void> {
      wantsForm = false;
      signedIn = false;
      flag(false);
      set("guest");
      await provider?.signOut();
    },

    mountSignIn(node: HTMLDivElement): () => void {
      provider?.mountSignIn(node);
      return () => provider?.unmountSignIn(node);
    },

    /** True when joins and REST calls should be made as the account. */
    usesAccount: () => configured && !asGuest && flagged(),

    /**
     * A fresh session token, or null to go on as a guest. Throws `account_unavailable` when the
     * player is signed in but no token can be had: never silently join as someone else.
     */
    async freshAccountToken(): Promise<string | null> {
      if (!configured || asGuest || !flagged()) return null;
      await settled();
      const { status } = useAuthStore.getState();
      if (status === "failed") throw unavailable();
      if (status !== "signedIn") return null;
      const token = await provider?.getToken();
      if (!token) throw unavailable();
      return token;
    },
  };
}

export const authSession = createAuthSession({
  configured: netConfig.clerkPublishableKey !== undefined,
});
