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
import { clampDistance, clampPitch, resolveCollisionDistance } from "./cameraMath";

// Reused every frame: nothing is allocated in useFrame.
const focus = new Vector3();
const direction = new Vector3();

interface CameraRigProps {
  player: RefObject<EcctrlHandle | null>;
}

/**
 * The only camera system. Drag orbits, the wheel zooms, and a Rapier ray from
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
    let dragging = false;

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0) return;
      dragging = true;
      canvas.setPointerCapture(event.pointerId);
    };
    const onPointerMove = (event: PointerEvent) => {
      if (!dragging) return;
      yaw.current -= event.movementX * CAMERA_ORBIT_SENSITIVITY;
      pitch.current = clampPitch(pitch.current + event.movementY * CAMERA_ORBIT_SENSITIVITY);
    };
    const onPointerEnd = (event: PointerEvent) => {
      dragging = false;
      if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    };
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      targetDistance.current = clampDistance(
        targetDistance.current + event.deltaY * CAMERA_ZOOM_SPEED,
      );
    };

    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerEnd);
    canvas.addEventListener("pointercancel", onPointerEnd);
    // Not passive, so preventDefault can stop the page from scrolling.
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerEnd);
      canvas.removeEventListener("pointercancel", onPointerEnd);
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
