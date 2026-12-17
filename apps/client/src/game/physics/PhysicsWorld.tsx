import { Suspense, type ReactNode } from "react";
import { Physics } from "@react-three/rapier";
import { GRAVITY } from "../scenes/sceneConstants";
import { useDevPhysicsDebug } from "./useDevPhysicsDebug";

interface PhysicsWorldProps {
  children: ReactNode;
}

const GRAVITY_VECTOR = [...GRAVITY] as [number, number, number];

export function PhysicsWorld({ children }: PhysicsWorldProps) {
  const debug = useDevPhysicsDebug();

  // Rapier loads its WASM asynchronously and suspends. Children (including the
  // ready signal) mount only once it is initialised, so the loading screen waits.
  return (
    <Suspense fallback={null}>
      <Physics gravity={GRAVITY_VECTOR} debug={debug}>
        {children}
      </Physics>
    </Suspense>
  );
}
