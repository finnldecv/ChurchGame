import { Sky } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useEffect } from "react";
import { FOG_NEAR_RATIO } from "../../settings/graphicsPresets";
import { MoveTargetMarker } from "../effects/MoveTargetMarker";
import { AudioDirector } from "../audio/AudioDirector";
import { Candles } from "../interactables/Candles";
import { Furniture } from "../interactables/Furniture";
import { GroundClickTarget } from "../interactables/GroundClickTarget";
import { useNearestInteractable } from "../interactables/useNearestInteractable";
import { Player } from "../player/Player";
import { RemoteNameTags } from "../remote/RemoteNameTags";
import { SpeechBubbles } from "../remote/SpeechBubbles";
import { RemotePlayers } from "../remote/RemotePlayers";
import { useGraphicsSettings } from "../useGraphicsSettings";
import { Church } from "./Church";
import {
  FOG_COLOR,
  GROUND_COLOR,
  GROUND_SIZE,
  HEMISPHERE_GROUND_COLOR,
  HEMISPHERE_INTENSITY,
  HEMISPHERE_SKY_COLOR,
  SHADOW_CAMERA_EXTENT,
  SHADOW_CAMERA_FAR,
  SHADOW_CAMERA_NEAR,
  SUN_COLOR,
  SUN_DIRECTION,
  SUN_INTENSITY,
} from "./sceneConstants";

const SUN_POSITION = [...SUN_DIRECTION] as [number, number, number];

export function World() {
  const { shadowMapSize, drawDistance } = useGraphicsSettings();
  const getState = useThree((state) => state.get);
  useNearestInteractable();

  // The canvas camera prop only applies at creation, so follow later changes.
  useEffect(() => {
    const { camera } = getState();
    camera.far = drawDistance;
    camera.updateProjectionMatrix();
  }, [getState, drawDistance]);

  return (
    <>
      <fog attach="fog" args={[FOG_COLOR, drawDistance * FOG_NEAR_RATIO, drawDistance]} />
      <directionalLight
        // A new shadow map size needs a new light: three keeps the old map.
        key={shadowMapSize}
        position={SUN_POSITION}
        color={SUN_COLOR}
        intensity={SUN_INTENSITY}
        castShadow={shadowMapSize > 0}
        shadow-mapSize={[shadowMapSize, shadowMapSize]}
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
      <Furniture />
      <Candles />
      <AudioDirector />
      <Player />
      <RemotePlayers />
      <RemoteNameTags />
      <SpeechBubbles />
      <GroundClickTarget />
      <MoveTargetMarker />
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[GROUND_SIZE, GROUND_SIZE]} />
        <meshStandardMaterial color={GROUND_COLOR} />
      </mesh>
    </>
  );
}
