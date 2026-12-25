import { Component, Suspense, lazy, useEffect, type ReactNode } from "react";
import { authSession } from "../../net/authSession";
import { useAuthStore } from "../../stores/authStore";

const ClerkBridge = lazy(() =>
  import("./ClerkBridge").then((module) => ({ default: module.ClerkBridge })),
);

/** A sign-in chunk that cannot be fetched must not take the church down with it. */
class LoadBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidCatch() {
    authSession.loadFailed();
  }

  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** Mounted for the whole visit, so a signed-in player keeps getting fresh tokens in the hall. */
export function AuthRoot() {
  const load = useAuthStore((state) => state.load);
  useEffect(() => authSession.start(), []);
  if (!load) return null;
  return (
    <LoadBoundary>
      <Suspense fallback={null}>
        <ClerkBridge />
      </Suspense>
    </LoadBoundary>
  );
}
