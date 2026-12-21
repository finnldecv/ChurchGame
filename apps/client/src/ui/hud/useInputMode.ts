import { useEffect } from "react";
import { modeFromPointerType, useInputModeStore } from "../../stores/inputModeStore";

/**
 * Keeps `inputModeStore` in step with the last real pointer: a touch sets `touch`, a mouse sets
 * `mouse`. Not the user agent, which lies on hybrid laptops. Mount once, in `App`.
 */
export function useInputMode(): void {
  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      const mode = modeFromPointerType(event.pointerType);
      if (mode) useInputModeStore.getState().setMode(mode);
    };
    window.addEventListener("pointerdown", onPointerDown, { capture: true, passive: true });
    return () => window.removeEventListener("pointerdown", onPointerDown, { capture: true });
  }, []);
}
