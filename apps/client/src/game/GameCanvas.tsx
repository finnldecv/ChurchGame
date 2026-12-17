import { KeyboardControls } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { KEYBOARD_MAP } from "../settings/inputBindings";
import { useSceneStore } from "../stores/sceneStore";
import { PhysicsWorld } from "./physics/PhysicsWorld";
import { MAX_PIXEL_RATIO } from "./scenes/sceneConstants";
import { World } from "./scenes/World";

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
  return (
    <KeyboardControls map={KEYBOARD_MAP}>
      <div className="absolute inset-0">
        <Canvas
          shadows="percentage"
          dpr={[1, MAX_PIXEL_RATIO]}
          camera={{ position: [0, 3, 12], fov: 60 }}
        >
          <PhysicsWorld>
            <World />
            <ReadySignal />
          </PhysicsWorld>
        </Canvas>
      </div>
    </KeyboardControls>
  );
}
