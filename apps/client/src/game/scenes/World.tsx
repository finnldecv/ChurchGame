import { useThree } from "@react-three/fiber";
import { useEffect } from "react";
import { DustMotes } from "../effects/DustMotes";
import { LightShafts } from "../effects/LightShafts";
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
import { GROUND_COLOR, GROUND_SIZE } from "./sceneConstants";
import { LightingRig } from "./LightingRig";

export function World() {
  const { drawDistance } = useGraphicsSettings();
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
      <LightingRig />
      <Church />
      <Furniture />
      <Candles />
      <LightShafts />
      <DustMotes />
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
