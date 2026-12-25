import { ClerkProvider, useAuth, useClerk } from "@clerk/react";
import { useEffect } from "react";
import { authSession } from "../../net/authSession";
import { netConfig } from "../../net/config";

// Clerk's own components, themed with our tokens. This file is the only one that imports Clerk, and
// it is loaded lazily (Spec 49): a guest downloads none of it. Clerk's components open their own
// connections, the one exception to "only net/ connects" (context/architecture.md).

const APPEARANCE = {
  variables: {
    colorPrimary: "var(--accent-primary)",
    colorPrimaryForeground: "var(--text-primary)",
    colorBackground: "var(--bg-surface)",
    colorForeground: "var(--text-primary)",
    colorMutedForeground: "var(--text-muted)",
    colorDanger: "var(--state-error)",
    fontFamily: "var(--font-sans)",
  },
  // The card sits inside our dialog, which is narrower than Clerk's default card.
  elements: {
    rootBox: { width: "100%" },
    cardBox: { width: "100%", maxWidth: "100%", boxShadow: "none" },
  },
};

/** Hands the loaded Clerk to `net/authSession`, which decides what to do with it. */
function Session() {
  const clerk = useClerk();
  const { isLoaded, isSignedIn } = useAuth();

  useEffect(() => {
    if (!isLoaded) return;
    authSession.setProvider({
      getToken: async () => (await clerk.session?.getToken()) ?? null,
      signOut: async () => {
        // Back to this page, not the site root.
        await clerk.signOut({ redirectUrl: window.location.pathname });
      },
      mountSignIn: (node) =>
        clerk.mountSignIn(node, {
          withSignUp: true,
          fallbackRedirectUrl: window.location.pathname,
          signUpFallbackRedirectUrl: window.location.pathname,
        }),
      unmountSignIn: (node) => clerk.unmountSignIn(node),
    });
    void authSession.sessionChanged(Boolean(isSignedIn));
  }, [clerk, isLoaded, isSignedIn]);

  return null;
}

export function ClerkBridge() {
  const key = netConfig.clerkPublishableKey;
  if (!key) return null;
  return (
    <ClerkProvider publishableKey={key} appearance={APPEARANCE}>
      <Session />
    </ClerkProvider>
  );
}
