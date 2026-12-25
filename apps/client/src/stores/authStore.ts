import { create } from "zustand";

/**
 * Where sign-in stands (Spec 49). `guest`: playing without an account. `loading`: the sign-in code
 * is being fetched. `signingIn`: its form is showing. `linking`: the server is attaching the
 * account. `failed`: something went wrong, `message` says what. Written only by `net/authSession`.
 */
export type AuthStatus = "guest" | "loading" | "signingIn" | "linking" | "signedIn" | "failed";

interface AuthState {
  status: AuthStatus;
  /** False without a publishable key: no sign-in control shows at all. */
  configured: boolean;
  /** True once the lazy sign-in code is wanted. It stays loaded. */
  load: boolean;
  /** A fixed friendly line while `failed`. */
  message?: string;
  reset: () => void;
}

const INITIAL = { status: "guest", configured: false, load: false, message: undefined } as const;

export const useAuthStore = create<AuthState>((set) => ({
  ...INITIAL,
  reset: () => set(INITIAL),
}));
