import { useFrame, useThree } from "@react-three/fiber";
import { useRapier } from "@react-three/rapier";
import type { EcctrlHandle } from "ecctrl";
import { useEffect, useRef, type RefObject } from "react";
import { MathUtils, Vector3 } from "three";
import {
  CAMERA_COLLISION_OFFSET,
  CAMERA_DEFAULT_DISTANCE,
  CAMERA_DEFAULT_PITCH,
  CAMERA_FOCUS_HEIGHT,
  CAMERA_FOLLOW_SMOOTHING,
  CAMERA_ORBIT_SENSITIVITY,
  CAMERA_RECOVER_SMOOTHING,
  CAMERA_ZOOM_SMOOTHING,
  CAMERA_ZOOM_SPEED,
} from "../../settings/cameraSettings";
import { TOUCH_ORBIT_SENSITIVITY } from "../../settings/touchSettings";
import { useMoveInputStore } from "../../stores/moveInputStore";
import { clampDistance, clampPitch, resolveCollisionDistance } from "./cameraMath";
import { pinchDistance, pointerSpan } from "./touchGestures";

// Reused every frame: nothing is allocated in useFrame.
const focus = new Vector3();
const direction = new Vector3();

interface CameraRigProps {
  player: RefObject<EcctrlHandle | null>;
}

/**
 * The only camera system. Drag orbits (one finger on touch), the wheel or a two-finger pinch zooms, and a Rapier ray from
 * the player's head pulls the camera in front of walls. Ecctrl reads the
 * camera direction for camera-relative movement, so this must stay the
 * default camera.
 */
export function CameraRig({ player }: CameraRigProps) {
  const camera = useThree((state) => state.camera);
  const canvas = useThree((state) => state.gl.domElement);
  const { world, rapier } = useRapier();

  const yaw = useRef(0);
  const pitch = useRef(CAMERA_DEFAULT_PITCH);
  const targetDistance = useRef(CAMERA_DEFAULT_DISTANCE);
  const zoomDistance = useRef(CAMERA_DEFAULT_DISTANCE);
  const finalDistance = useRef(CAMERA_DEFAULT_DISTANCE);
  const focusReady = useRef(false);
  const ray = useRef<InstanceType<typeof rapier.Ray> | null>(null);

  useEffect(() => {
    focusReady.current = false;
    // Pointers by id: the first free one orbits, a second starts a pinch.
    const pointers = new Map<number, { x: number; y: number }>();
    let pinchSpan = 0;

    const spanOfFirstTwo = () => {
      const [a, b] = pointers.values();
      return a && b ? pointerSpan(a.x, a.y, b.x, b.y) : 0;
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      // The joystick thumb is not a camera finger.
      if (event.pointerId === useMoveInputStore.getState().pointerId) return;
      if (pointers.size >= 2) return;
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      canvas.setPointerCapture(event.pointerId);
      if (pointers.size === 2) pinchSpan = spanOfFirstTwo();
    };
    const onPointerMove = (event: PointerEvent) => {
      const last = pointers.get(event.pointerId);
      if (!last) return;
      if (pointers.size === 1) {
        const touch = event.pointerType !== "mouse";
        const dx = touch ? event.clientX - last.x : event.movementX;
        const dy = touch ? event.clientY - last.y : event.movementY;
        const sensitivity = touch ? TOUCH_ORBIT_SENSITIVITY : CAMERA_ORBIT_SENSITIVITY;
        yaw.current -= dx * sensitivity;
        pitch.current = clampPitch(pitch.current + dy * sensitivity);
      }
      last.x = event.clientX;
      last.y = event.clientY;
      if (pointers.size === 2) {
        const span = spanOfFirstTwo();
        targetDistance.current = pinchDistance(targetDistance.current, pinchSpan, span);
        pinchSpan = span;
      }
    };
    const onPointerEnd = (event: PointerEvent) => {
      pointers.delete(event.pointerId);
      // One finger left after a pinch: it keeps orbiting from where it is, with no jump.
      pinchSpan = 0;
      if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    };
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      targetDistance.current = clampDistance(
        targetDistance.current + event.deltaY * CAMERA_ZOOM_SPEED,
      );
    };
    // A long press on touch must not open the browser's context menu over the game.
    const onContextMenu = (event: Event) => {
      if ((event as PointerEvent).pointerType === "touch") event.preventDefault();
    };

    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerEnd);
    canvas.addEventListener("pointercancel", onPointerEnd);
    canvas.addEventListener("contextmenu", onContextMenu);
    // Not passive, so preventDefault can stop the page from scrolling.
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerEnd);
      canvas.removeEventListener("pointercancel", onPointerEnd);
      canvas.removeEventListener("contextmenu", onContextMenu);
      canvas.removeEventListener("wheel", onWheel);
    };
  }, [canvas]);

  useFrame((_, delta) => {
    const handle = player.current;
    if (!handle) return;
    const dt = Math.min(delta, 0.1);

    // Follow: damp the focus point so physics steps do not show as jitter.
    const { x, y, z } = handle.currPos;
    const headY = y + CAMERA_FOCUS_HEIGHT;
    if (!focusReady.current) {
      focus.set(x, headY, z);
      focusReady.current = true;
    } else {
      const k = 1 - Math.exp(-CAMERA_FOLLOW_SMOOTHING * dt);
      focus.x = MathUtils.lerp(focus.x, x, k);
      focus.y = MathUtils.lerp(focus.y, headY, k);
      focus.z = MathUtils.lerp(focus.z, z, k);
    }

    // Zoom eases toward the wheel target.
    zoomDistance.current = MathUtils.damp(
      zoomDistance.current,
      targetDistance.current,
      CAMERA_ZOOM_SMOOTHING,
      dt,
    );

    // Unit vector from the focus toward the camera.
    const cosPitch = Math.cos(pitch.current);
    direction.set(
      Math.sin(yaw.current) * cosPitch,
      Math.sin(pitch.current),
      Math.cos(yaw.current) * cosPitch,
    );

    // Collision: one ray per frame, excluding the player's own body.
    ray.current ??= new rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 });
    const r = ray.current;
    r.origin.x = focus.x;
    r.origin.y = focus.y;
    r.origin.z = focus.z;
    r.dir.x = direction.x;
    r.dir.y = direction.y;
    r.dir.z = direction.z;
    const hit = world.castRay(
      r,
      zoomDistance.current,
      true,
      undefined,
      undefined,
      undefined,
      handle.body,
    );
    const allowed = resolveCollisionDistance(
      zoomDistance.current,
      hit ? hit.timeOfImpact : null,
      CAMERA_COLLISION_OFFSET,
    );

    // Pull in instantly (never show the inside of a wall), ease back out.
    finalDistance.current =
      allowed < finalDistance.current
        ? allowed
        : MathUtils.damp(finalDistance.current, allowed, CAMERA_RECOVER_SMOOTHING, dt);

    camera.position.copy(focus).addScaledVector(direction, finalDistance.current);
    camera.lookAt(focus);
  });

  return null;
}
