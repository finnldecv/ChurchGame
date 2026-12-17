import { useKeyboardControls } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { Ecctrl, type EcctrlHandle } from "ecctrl";
import { EcctrlCameraControls, type EcctrlCameraControlsHandle } from "ecctrl/camera";
import { useRef } from "react";
import {
  PLAYER_HEIGHT,
  PLAYER_RADIUS,
  RUN_SPEED,
  WALK_SPEED,
  type AnimationName,
} from "@church/shared";
import type { InputAction } from "../../settings/inputBindings";
import { usePlayerStore } from "../../stores/playerStore";
import { deriveAnimation } from "./deriveAnimation";
import { PlayerAvatar } from "./PlayerAvatar";
import { PLAYER_SPAWN_POSITION } from "./spawn";
import { useRespawn } from "./useRespawn";

const CAPSULE_HALF_HEIGHT = (PLAYER_HEIGHT - 2 * PLAYER_RADIUS) / 2;

// Reused every frame: ecctrl copies the fields and keeps no reference.
const movementInput = {
  forward: false,
  backward: false,
  leftward: false,
  rightward: false,
  run: false,
};

export function Player() {
  const ecctrl = useRef<EcctrlHandle>(null);
  const cameraControls = useRef<EcctrlCameraControlsHandle>(null);
  const lastAnimation = useRef<AnimationName>("idle");
  const [, getKeys] = useKeyboardControls<InputAction>();

  useRespawn(ecctrl);

  useFrame(() => {
    const handle = ecctrl.current;
    if (!handle) return;

    const keys = getKeys();
    movementInput.forward = keys.forward;
    movementInput.backward = keys.backward;
    movementInput.leftward = keys.leftward;
    movementInput.rightward = keys.rightward;
    movementInput.run = keys.run;
    handle.setMovement(movementInput);

    const { x, z } = handle.currLinVel;
    const animation = deriveAnimation(Math.hypot(x, z), keys.run);
    // Discrete event: the store is written only when the state changes.
    if (animation !== lastAnimation.current) {
      lastAnimation.current = animation;
      usePlayerStore.getState().setAnimation(animation);
    }

    // Temporary fixed-distance follow; Spec 07 replaces it.
    const { x: px, y: py, z: pz } = handle.currPos;
    cameraControls.current?.moveTo(px, py, pz, true);
  });

  return (
    <>
      <Ecctrl
        ref={ecctrl}
        position={[PLAYER_SPAWN_POSITION.x, PLAYER_SPAWN_POSITION.y, PLAYER_SPAWN_POSITION.z]}
        capsuleHalfHeight={CAPSULE_HALF_HEIGHT}
        capsuleRadius={PLAYER_RADIUS}
        maxWalkVel={WALK_SPEED}
        maxRunVel={RUN_SPEED}
        enableToggleRun={false}
      >
        <PlayerAvatar />
      </Ecctrl>
      <EcctrlCameraControls ref={cameraControls} makeDefault />
    </>
  );
}
