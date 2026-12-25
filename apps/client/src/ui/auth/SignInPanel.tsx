import { useEffect, useRef } from "react";
import { authSession } from "../../net/authSession";
import { Button } from "../components/Button";

/**
 * Clerk's sign-in and sign-up form, inside our own dialog: a second pop-up would sit outside the
 * dialog's focus loop and could not be clicked.
 */
export function SignInPanel() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (node) return authSession.mountSignIn(node);
  }, []);
  return (
    <div className="flex flex-col gap-3">
      <div ref={ref} />
      <Button variant="secondary" autoFocus onClick={() => authSession.cancelSignIn()}>
        Back
      </Button>
    </div>
  );
}
