import { PLAYER_HEIGHT } from "@church/shared";
import { NAME_TAG_HEAD_MARGIN } from "../../settings/remoteSettings";
import { scaleFor } from "./avatarLook";

/**
 * The top of the head of a drawn avatar above its feet, in meters. The model is `PLAYER_HEIGHT`
 * tall and the preset only stretches it about the feet, so the capsule and the rig share it.
 * An unknown preset id reads as the default look.
 */
export function headHeightFor(presetId: string): number {
  return PLAYER_HEIGHT * scaleFor(presetId).height;
}

/** Where a name tag or speech bubble is anchored above the feet: the head plus a margin. */
export function tagAnchorHeightFor(presetId: string): number {
  return headHeightFor(presetId) + NAME_TAG_HEAD_MARGIN;
}
