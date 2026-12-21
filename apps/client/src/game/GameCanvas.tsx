import { KeyboardControls } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { KEYBOARD_MAP } from "../settings/inputBindings";
import { useSceneStore } from "../stores/sceneStore";
import { DevStats } from "./debug/DevStats";
import { PostEffects } from "./effects/PostEffects";
import { PhysicsWorld } from "./physics/PhysicsWorld";
import { World } from "./scenes/World";
import { usePageVisible } from "./usePageVisible";
import { useGraphicsSettings } from "./useGraphicsSettings";

function ReadySignal() {
  useFrame(() => {
    // Why: the loading screen waits for the first rendered frame. The guard
    // makes this the only store write from useFrame and it runs once.
    const { ready, setReady } = useSceneStore.getState();
    if (!ready) setReady();
  });
  return null;
}

export function GameCanvas() {
  const { pixelRatioMax, antialias, shadowMapSize, drawDistance } = useGraphicsSettings();
  // A hidden page draws nothing: saves battery and heat, and R3F resets its clock on resume.
  const visible = usePageVisible();

  return (
    <KeyboardControls map={KEYBOARD_MAP}>
      {/* The last stop of focusReturn: focus lands here when nothing better exists. */}
      <div
        data-focus-fallback="canvas"
        tabIndex={-1}
        className="absolute inset-0 touch-none outline-none select-none [-webkit-touch-callout:none]"
      >
        {/* Antialiasing is fixed at context creation, so a change re-creates the
            canvas. It differs exactly where shadows switch on or off, which also
            needs a fresh renderer. */}
        <Canvas
          key={String(antialias)}
          frameloop={visible ? "always" : "never"}
          shadows={shadowMapSize > 0 ? "percentage" : false}
          dpr={[1, pixelRatioMax]}
          gl={{ antialias }}
          camera={{ position: [0, 3, 12], fov: 60, far: drawDistance }}
        >
          <PhysicsWorld>
            <World />
            <ReadySignal />
          </PhysicsWorld>
          <PostEffects />
          {import.meta.env.DEV && <DevStats />}
        </Canvas>
      </div>
    </KeyboardControls>
  );
}
