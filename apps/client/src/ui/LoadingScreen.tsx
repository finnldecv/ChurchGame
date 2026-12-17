import { useEffect, useState } from "react";
import { useProgress } from "@react-three/drei";
import { useSceneStore } from "../stores/sceneStore";
import { LOADING_TIPS } from "./loadingTips";
import { isLoadingVisible } from "./loadingState";

const TIP_INTERVAL_MS = 4000;

export function LoadingScreen() {
  const ready = useSceneStore((state) => state.ready);
  const { active, progress } = useProgress();
  const visible = isLoadingVisible(ready, active, progress);

  const [mounted, setMounted] = useState(true);
  const [tipIndex, setTipIndex] = useState(0);

  useEffect(() => {
    if (!mounted) return;
    const id = window.setInterval(() => {
      setTipIndex((index) => (index + 1) % LOADING_TIPS.length);
    }, TIP_INTERVAL_MS);
    return () => window.clearInterval(id);
  }, [mounted]);

  if (!mounted) return null;

  // With no assets, progress stays 0 until ready, so show a full bar once ready.
  const shown = Math.round(ready && !active ? 100 : progress);

  return (
    <div
      className={`bg-bg-base absolute inset-0 z-20 flex flex-col items-center justify-center gap-8 px-6 transition-opacity duration-250 ease-out ${
        visible ? "opacity-100" : "pointer-events-none opacity-0"
      }`}
      onTransitionEnd={() => {
        if (!visible) setMounted(false);
      }}
    >
      <h1 className="text-text-inverse text-center font-serif text-4xl font-semibold">
        Church Online
      </h1>
      <div
        role="progressbar"
        aria-label="Loading"
        aria-valuenow={shown}
        aria-valuemin={0}
        aria-valuemax={100}
        className="bg-bg-hud h-2 w-full max-w-xs overflow-hidden rounded-full"
      >
        <div
          className="bg-accent-primary h-full rounded-full transition-[width] duration-200 ease-out"
          style={{ width: `${shown}%` }}
        />
      </div>
      <p className="text-text-muted min-h-12 text-center">{LOADING_TIPS[tipIndex]}</p>
    </div>
  );
}
