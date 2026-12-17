import { Sky } from "@react-three/drei";
import { MoveTargetMarker } from "../effects/MoveTargetMarker";
import { GroundClickTarget } from "../interactables/GroundClickTarget";
import { Player } from "../player/Player";
import { Church } from "./Church";
import {
  GROUND_COLOR,
  GROUND_SIZE,
  HEMISPHERE_GROUND_COLOR,
  HEMISPHERE_INTENSITY,
  HEMISPHERE_SKY_COLOR,
  SHADOW_CAMERA_EXTENT,
  SHADOW_CAMERA_FAR,
  SHADOW_CAMERA_NEAR,
  SHADOW_MAP_SIZE,
  SUN_COLOR,
  SUN_DIRECTION,
  SUN_INTENSITY,
} from "./sceneConstants";

const SUN_POSITION = [...SUN_DIRECTION] as [number, number, number];
const SHADOW_MAP_DIMENSIONS = [SHADOW_MAP_SIZE, SHADOW_MAP_SIZE] as [number, number];

export function World() {
  return (
    <>
      <directionalLight
        position={SUN_POSITION}
        color={SUN_COLOR}
        intensity={SUN_INTENSITY}
        castShadow
        shadow-mapSize={SHADOW_MAP_DIMENSIONS}
        shadow-camera-left={-SHADOW_CAMERA_EXTENT}
        shadow-camera-right={SHADOW_CAMERA_EXTENT}
        shadow-camera-top={SHADOW_CAMERA_EXTENT}
        shadow-camera-bottom={-SHADOW_CAMERA_EXTENT}
        shadow-camera-near={SHADOW_CAMERA_NEAR}
        shadow-camera-far={SHADOW_CAMERA_FAR}
      />
      <hemisphereLight
        args={[HEMISPHERE_SKY_COLOR, HEMISPHERE_GROUND_COLOR, HEMISPHERE_INTENSITY]}
      />
      <Sky sunPosition={SUN_POSITION} />
      <Church />
      <Player />
      <GroundClickTarget />
      <MoveTargetMarker />
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[GROUND_SIZE, GROUND_SIZE]} />
        <meshStandardMaterial color={GROUND_COLOR} />
      </mesh>
    </>
  );
}
