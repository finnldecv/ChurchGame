import { useKeyboardControls } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { Ecctrl, type EcctrlHandle } from "ecctrl";
import { useRef } from "react";
import { Vector3 } from "three";
import {
  PLAYER_HEIGHT,
  PLAYER_RADIUS,
  RUN_SPEED,
  WALK_SPEED,
  type AnimationName,
} from "@church/shared";
import { isTypingTarget } from "../../settings/isTypingTarget";
import type { InputAction } from "../../settings/inputBindings";
import { useConnectionStore } from "../../stores/connectionStore";
import { useMoveTargetStore, type MoveTarget } from "../../stores/moveTargetStore";
import { usePlayerStore } from "../../stores/playerStore";
import { CameraRig } from "../camera/CameraRig";
import {
  STUCK_CHECK_SECONDS,
  directionToTarget,
  hasArrived,
  isStuck,
  type DirectionResult,
} from "./clickToMove";
import { deriveAnimation } from "./deriveAnimation";
import { MovementBroadcaster } from "./MovementBroadcaster";
import { PlayerAvatar } from "./PlayerAvatar";
import { PLAYER_SPAWN_POSITION } from "./spawn";
import { useRespawn } from "./useRespawn";
import { useSpawnTeleport } from "./useSpawnTeleport";

const CAPSULE_HALF_HEIGHT = (PLAYER_HEIGHT - 2 * PLAYER_RADIUS) / 2;

// Reused every frame: ecctrl copies the fields and keeps no reference.
const movementInput = {
  forward: false,
  backward: false,
  leftward: false,
  rightward: false,
  run: false,
  // Camera-relative input used by click-to-move; (0, 0) means unused.
  joystick: { x: 0, y: 0 },
};

// Stands in for the keyboard state while input is gated.
const NO_KEYS = {
  forward: false,
  backward: false,
  leftward: false,
  rightward: false,
  run: false,
};

// Reused click-to-move scratch values.
const toTarget: DirectionResult = { x: 0, z: 0, distance: 0 };
const cameraForward = new Vector3();

export function Player() {
  const ecctrl = useRef<EcctrlHandle>(null);
  const camera = useThree((state) => state.camera);
  const walkTarget = useRef<MoveTarget | null>(null);
  const stuckWindow = useRef({ elapsed: 0, distance: 0 });
  const lastAnimation = useRef<AnimationName>("idle");
  const [, getKeys] = useKeyboardControls<InputAction>();

  useRespawn(ecctrl);
  useSpawnTeleport(ecctrl);

  useFrame((_, delta) => {
    const handle = ecctrl.current;
    if (!handle) return;

    // Input gate: before the join completes the avatar does not exist for others, so it
    // ignores the keyboard and click-to-move. The camera still works.
    // Also while reconnecting: the avatar still moves, nothing is sent until it is back.
    const status = useConnectionStore.getState().status;
    const joined = status === "connected" || status === "reconnecting";
    // Also while a text field has focus: typing "wasd" in the chat box must not walk.
    const typing = isTypingTarget(document.activeElement);
    const keys = joined && !typing ? getKeys() : NO_KEYS;
    if (!joined && useMoveTargetStore.getState().target)
      useMoveTargetStore.getState().clearTarget();
    const keyboardMoving = keys.forward || keys.backward || keys.leftward || keys.rightward;
    const moveStore = useMoveTargetStore.getState();
    if (keyboardMoving && moveStore.target) moveStore.clearTarget();
    const target = useMoveTargetStore.getState().target;

    movementInput.joystick.x = 0;
    movementInput.joystick.y = 0;
    if (target) {
      directionToTarget(handle.currPos, target, toTarget);
      if (target !== walkTarget.current) {
        // New walk: restart the progress window.
        walkTarget.current = target;
        stuckWindow.current.elapsed = 0;
        stuckWindow.current.distance = toTarget.distance;
      }
      stuckWindow.current.elapsed += delta;
      // Progress toward the target, so sliding along a wall does not count.
      const moved = stuckWindow.current.distance - toTarget.distance;
      if (hasArrived(toTarget.distance) || isStuck(moved, stuckWindow.current.elapsed)) {
        moveStore.clearTarget();
      } else {
        if (stuckWindow.current.elapsed >= STUCK_CHECK_SECONDS) {
          stuckWindow.current.elapsed = 0;
          stuckWindow.current.distance = toTarget.distance;
        }
        // Express the world direction in camera space, as ecctrl expects.
        camera.getWorldDirection(cameraForward);
        const fLength = Math.hypot(cameraForward.x, cameraForward.z) || 1;
        const fx = cameraForward.x / fLength;
        const fz = cameraForward.z / fLength;
        movementInput.joystick.y = toTarget.x * fx + toTarget.z * fz;
        movementInput.joystick.x = -toTarget.x * fz + toTarget.z * fx;
      }
    } else {
      walkTarget.current = null;
    }

    const walkingToTarget = movementInput.joystick.x !== 0 || movementInput.joystick.y !== 0;
    movementInput.forward = keys.forward;
    movementInput.backward = keys.backward;
    movementInput.leftward = keys.leftward;
    movementInput.rightward = keys.rightward;
    // Click-to-move always walks.
    movementInput.run = walkingToTarget ? false : keys.run;
    handle.setMovement(movementInput);

    const { x, z } = handle.currLinVel;
    const animation = deriveAnimation(Math.hypot(x, z), movementInput.run);
    // Discrete event: the store is written only when the state changes.
    if (animation !== lastAnimation.current) {
      lastAnimation.current = animation;
      usePlayerStore.getState().setAnimation(animation);
    }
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
      <MovementBroadcaster ecctrl={ecctrl} />
      <CameraRig player={ecctrl} />
    </>
  );
}
