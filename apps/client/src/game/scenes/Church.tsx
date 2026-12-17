import { Chapel } from "./areas/Chapel";
import { Courtyard } from "./areas/Courtyard";
import { Garden } from "./areas/Garden";
import { Nave } from "./areas/Nave";
import { GroundCollider } from "./GroundCollider";

export function Church() {
  return (
    <>
      <GroundCollider />
      <Courtyard />
      <Nave />
      <Chapel />
      <Garden />
    </>
  );
}
