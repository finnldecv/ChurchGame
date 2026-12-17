import { useFrame } from "@react-three/fiber";
import type { RefObject } from "react";
import type { EcctrlHandle } from "ecctrl";
import { PLAYER_HEIGHT } from "@church/shared";
import { sendLocalPose } from "../../net/localPose";
import type { LocalPose } from "../../net/movementSender";
import { usePlayerStore } from "../../stores/playerStore";
import { localPosition } from "./localPosition";

// Reused every frame: no allocation in the loop.
const pose: LocalPose = { x: 0, y: 0, z: 0, rotY: 0, anim: "idle" };

/**
 * Hands the local player's pose to the `net/` sender each frame. The sender decides when to
 * send; this component never touches the room (invariant 5). Renders nothing.
 */
export function MovementBroadcaster({ ecctrl }: { ecctrl: RefObject<EcctrlHandle | null> }) {
  useFrame((_, delta) => {
    const handle = ecctrl.current;
    if (!handle) return;
    const { x: px, y: py, z: pz } = handle.currPos;
    const { y: qy, w: qw, x: qx, z: qz } = handle.currQuat;
    pose.x = px;
    // The body origin is the capsule center; the server works with the feet.
    pose.y = py - PLAYER_HEIGHT / 2;
    pose.z = pz;
    localPosition.x = pose.x;
    localPosition.y = pose.y;
    localPosition.z = pose.z;
    // Yaw of the body quaternion (rotation about Y).
    pose.rotY = Math.atan2(2 * (qw * qy + qx * qz), 1 - 2 * (qy * qy + qz * qz));
    const { animation, seatId } = usePlayerStore.getState();
    pose.anim = animation;
    // Seated: the server holds us at the seat, so nothing is sent. (A `move` from here would be
    // read as walking off and free the seat.)
    if (seatId === "") sendLocalPose(delta, pose);
  });
  return null;
}
