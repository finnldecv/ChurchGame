import { useEffect } from "react";
import { isTypingTarget } from "../../settings/isTypingTarget";
import { keyboardInset } from "./keyboardInset";

/**
 * Publishes the on-screen keyboard's height as `--keyboard-inset` on the root element, so the
 * chat sheet and modals can lift above it where the browser does not resize the layout (iOS
 * Safari). When a text field gets focus, it is scrolled into view once the keyboard is up. Mount
 * once, in `App`.
 */
export function useKeyboardInset(): void {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const root = document.documentElement;
    let last = -1;

    const update = () => {
      const inset = keyboardInset(window.innerHeight, viewport.height, viewport.offsetTop);
      if (inset === last) return;
      last = inset;
      root.style.setProperty("--keyboard-inset", `${inset}px`);
      if (inset > 0 && isTypingTarget(document.activeElement)) {
        document.activeElement?.scrollIntoView({ block: "center", behavior: "instant" });
      }
    };
    const onFocusIn = (event: FocusEvent) => {
      if (!isTypingTarget(event.target)) return;
      // The keyboard animates in; look again once it has had time to appear.
      window.setTimeout(update, 300);
    };

    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    document.addEventListener("focusin", onFocusIn);
    update();
    return () => {
      viewport.removeEventListener("resize", update);
      viewport.removeEventListener("scroll", update);
      document.removeEventListener("focusin", onFocusIn);
      root.style.removeProperty("--keyboard-inset");
    };
  }, []);
}
