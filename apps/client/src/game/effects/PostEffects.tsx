import { lazy, Suspense } from "react";
import { useGraphicsSettings } from "../useGraphicsSettings";

const BloomPass = lazy(() => import("./BloomPass").then((m) => ({ default: m.BloomPass })));

/** Post-processing for presets that ask for it. Unmounting disposes the composer. */
export function PostEffects() {
  const { bloom } = useGraphicsSettings();
  if (!bloom) return null;
  return (
    <Suspense fallback={null}>
      <BloomPass />
    </Suspense>
  );
}
