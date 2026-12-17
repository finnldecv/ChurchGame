import { useEffect } from "react";
import { isTypingTarget } from "../../settings/isTypingTarget";
import { useSceneStore } from "../../stores/sceneStore";

/** Dev builds only: the backquote key toggles the Rapier debug renderer. */
export function useDevPhysicsDebug(): boolean {
  useEffect(() => {
    if (!import.meta.env.DEV) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code === "Backquote" && !event.repeat && !isTypingTarget(event.target)) {
        useSceneStore.getState().togglePhysicsDebug();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const enabled = useSceneStore((state) => state.physicsDebug);
  return import.meta.env.DEV && enabled;
}
