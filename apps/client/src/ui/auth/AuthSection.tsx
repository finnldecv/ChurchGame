import { authSession } from "../../net/authSession";
import { signOutAccount } from "../../net/connection";
import { ACCOUNT_UNAVAILABLE_TEXT } from "../../net/joinError";
import { useAuthStore } from "../../stores/authStore";
import { useConnectionStore } from "../../stores/connectionStore";
import { Button } from "../components/Button";

function GuestButton({ disabled }: { disabled: boolean }) {
  return (
    <Button variant="secondary" disabled={disabled} onClick={() => authSession.playAsGuest()}>
      Play as guest
    </Button>
  );
}

function retry() {
  // The sign-in code itself did not load: only a fresh page can try again.
  if (authSession.isLoaded()) void authSession.retry();
  else window.location.reload();
}

/** The account line under the avatar creator's form. Nothing without a publishable key. */
export function AuthSection() {
  const configured = useAuthStore((state) => state.configured);
  const status = useAuthStore((state) => state.status);
  const message = useAuthStore((state) => state.message);
  const joinRefused = useConnectionStore(
    (state) => state.errorMessage === ACCOUNT_UNAVAILABLE_TEXT,
  );
  const connecting = useConnectionStore((state) => state.status === "connecting");
  if (!configured) return null;

  if (status === "guest" || status === "signingIn") {
    return (
      <Button variant="secondary" disabled={connecting} onClick={() => authSession.startSignIn()}>
        Sign in or create account
      </Button>
    );
  }
  if (status === "signedIn") {
    return (
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-3">
          <p role="status" className="text-sm font-semibold">
            Signed in
          </p>
          <Button variant="secondary" disabled={connecting} onClick={() => void signOutAccount()}>
            Sign out
          </Button>
        </div>
        {joinRefused && <GuestButton disabled={connecting} />}
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      {status === "failed" ? (
        <>
          <p role="alert" className="text-state-error text-sm">
            {message}
          </p>
          <Button variant="secondary" disabled={connecting} onClick={retry}>
            Try again
          </Button>
        </>
      ) : (
        <p role="status" className="text-text-muted text-sm">
          {status === "loading" ? "Loading sign-in…" : "Signing in…"}
        </p>
      )}
      <GuestButton disabled={connecting} />
    </div>
  );
}
