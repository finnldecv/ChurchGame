import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import { DoubleSide, MeshBasicMaterial, RingGeometry, type Mesh } from "three";
import { useMoveTargetStore } from "../../stores/moveTargetStore";
import {
  MOVE_MARKER_COLOR,
  MOVE_MARKER_HEIGHT,
  MOVE_MARKER_INNER_RADIUS,
  MOVE_MARKER_OUTER_RADIUS,
  MOVE_MARKER_PULSE_AMOUNT,
  MOVE_MARKER_PULSE_SPEED,
} from "../scenes/sceneConstants";

/** Ring at the click-to-move target, shown only while a target exists. */
export function MoveTargetMarker() {
  const target = useMoveTargetStore((state) => state.target);
  const mesh = useRef<Mesh>(null);

  const geometry = useMemo(() => {
    const ring = new RingGeometry(MOVE_MARKER_INNER_RADIUS, MOVE_MARKER_OUTER_RADIUS, 32);
    ring.rotateX(-Math.PI / 2);
    return ring;
  }, []);
  const material = useMemo(
    () =>
      new MeshBasicMaterial({
        color: MOVE_MARKER_COLOR,
        side: DoubleSide,
        transparent: true,
        depthWrite: false,
      }),
    [],
  );

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  useFrame(({ clock }) => {
    if (!mesh.current) return;
    const pulse =
      1 + Math.sin(clock.elapsedTime * MOVE_MARKER_PULSE_SPEED) * MOVE_MARKER_PULSE_AMOUNT;
    mesh.current.scale.set(pulse, 1, pulse);
  });

  if (!target) return null;
  return (
    <mesh
      ref={mesh}
      geometry={geometry}
      material={material}
      position={[target.x, MOVE_MARKER_HEIGHT, target.z]}
      renderOrder={1}
    />
  );
}
