import { useEffect, useRef } from "react";
import {
  JOYSTICK_BASE_PX,
  JOYSTICK_KNOB_PX,
  JOYSTICK_ZONE_FRACTION,
} from "../../settings/touchSettings";
import { claimJoystickPointer, releaseJoystick, writeMoveInput } from "../../stores/moveInputStore";
import {
  clampBaseCenter,
  computeJoystick,
  createJoystickReading,
  resetJoystick,
} from "./joystickMath";

const RADIUS = JOYSTICK_BASE_PX / 2;

/**
 * The floating virtual joystick. It appears where a left thumb touches bare canvas (the left half
 * of the screen) and disappears on release. Touches on a HUD control never reach it, because it
 * only starts when the touch lands on the canvas itself.
 *
 * It listens on `window` and draws by writing styles to two refs, so a move costs no React render.
 * The vector goes to `moveInputStore`, which `Player` reads every frame. The container ignores
 * pointer events (the world behind stays clickable).
 */
export function VirtualJoystick() {
  const base = useRef<HTMLDivElement>(null);
  const knob = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const reading = createJoystickReading();
    let pointerId = -1;
    let originX = 0;
    let originY = 0;

    const hide = () => {
      pointerId = -1;
      resetJoystick(reading);
      releaseJoystick();
      if (base.current) base.current.style.display = "none";
    };

    const onPointerDown = (event: PointerEvent) => {
      if (pointerId !== -1 || event.pointerType !== "touch") return;
      if (!(event.target instanceof HTMLCanvasElement)) return;
      if (event.clientX > window.innerWidth * JOYSTICK_ZONE_FRACTION) return;
      pointerId = event.pointerId;
      originX = clampBaseCenter(event.clientX, window.innerWidth, RADIUS);
      originY = clampBaseCenter(event.clientY, window.innerHeight, RADIUS);
      claimJoystickPointer(pointerId);
      if (base.current) {
        base.current.style.display = "block";
        base.current.style.transform = `translate(${originX - RADIUS}px, ${originY - RADIUS}px)`;
      }
      if (knob.current) knob.current.style.transform = "translate(0px, 0px)";
    };

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerId !== pointerId) return;
      computeJoystick(event.clientX - originX, event.clientY - originY, reading, RADIUS);
      writeMoveInput(reading.x, reading.y, reading.magnitude, reading.run);
      if (knob.current) {
        knob.current.style.transform = `translate(${reading.knobX}px, ${reading.knobY}px)`;
      }
    };

    const onPointerEnd = (event: PointerEvent) => {
      if (event.pointerId === pointerId) hide();
    };

    // Capture on the way down so the joystick claims the pointer before the camera sees it; the
    // rest run after R3F's handlers, so a tap on the joystick area is still known to the ground.
    window.addEventListener("pointerdown", onPointerDown, { capture: true });
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerEnd);
    window.addEventListener("pointercancel", onPointerEnd);
    // Leaving the page with a thumb down must not leave the avatar walking.
    window.addEventListener("blur", hide);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, { capture: true });
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerEnd);
      window.removeEventListener("pointercancel", onPointerEnd);
      window.removeEventListener("blur", hide);
      document.removeEventListener("visibilitychange", hide);
      hide();
    };
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 z-(--z-hud)" aria-hidden="true">
      <div
        ref={base}
        data-testid="virtual-joystick"
        className="border-text-inverse/60 bg-bg-hud absolute top-0 left-0 hidden rounded-full border-2"
        style={{ width: JOYSTICK_BASE_PX, height: JOYSTICK_BASE_PX }}
      >
        <div
          ref={knob}
          className="bg-accent-primary absolute rounded-full shadow-md"
          style={{
            width: JOYSTICK_KNOB_PX,
            height: JOYSTICK_KNOB_PX,
            left: (JOYSTICK_BASE_PX - JOYSTICK_KNOB_PX) / 2,
            top: (JOYSTICK_BASE_PX - JOYSTICK_KNOB_PX) / 2,
          }}
        />
      </div>
    </div>
  );
}
