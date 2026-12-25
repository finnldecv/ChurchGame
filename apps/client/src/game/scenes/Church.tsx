import { useEffect } from "react";
import { loadAssetManifest } from "../assets/assetManifest";
import { useAssetStreaming } from "../assets/useAssetStreaming";
import { Chapel } from "./areas/Chapel";
import { Courtyard } from "./areas/Courtyard";
import { Garden } from "./areas/Garden";
import { Nave } from "./areas/Nave";
import { ChurchRoof } from "./ChurchRoof";
import { Decor } from "./Decor";
import { GroundCollider } from "./GroundCollider";

export function Church() {
  // The manifest decides which areas, props and decor are drawn from models. Without one the
  // whole church is the grey-box (Spec 30).
  useEffect(() => {
    void loadAssetManifest();
  }, []);
  // The courtyard loads with the first screen; the other models stream in after the join.
  useAssetStreaming();

  return (
    <>
      <GroundCollider />
      <Courtyard />
      <Nave />
      <Chapel />
      <ChurchRoof />
      <Garden />
      <Decor />
    </>
  );
}
