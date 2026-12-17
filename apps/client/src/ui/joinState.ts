import { DISPLAY_NAME_MAX, DISPLAY_NAME_MIN, displayNameSchema } from "@church/shared";
import type { ConnectionStatus } from "../stores/connectionStore";

/**
 * The join modal shows once the scene is ready, until the player is connected. It stays hidden
 * while reconnecting: the avatar keeps its place and the HUD pill tells the player.
 */
export function isJoinModalVisible({
  sceneReady,
  status,
}: {
  sceneReady: boolean;
  status: ConnectionStatus;
}): boolean {
  return sceneReady && status !== "connected" && status !== "reconnecting";
}

export type NameCheck = { ok: true; name: string } | { ok: false; message: string };

/** Validates with the same shared schema the server uses. */
export function checkName(raw: string): NameCheck {
  const parsed = displayNameSchema.safeParse(raw);
  if (parsed.success) return { ok: true, name: parsed.data };
  const issue = parsed.error.issues[0];
  if (issue?.code === "too_small") {
    return { ok: false, message: `Name must be at least ${DISPLAY_NAME_MIN} characters` };
  }
  if (issue?.code === "too_big") {
    return { ok: false, message: `Name must be at most ${DISPLAY_NAME_MAX} characters` };
  }
  return { ok: false, message: issue?.message ?? "Enter a valid name" };
}

export function canSubmit(raw: string, status: ConnectionStatus): boolean {
  return status !== "connecting" && checkName(raw).ok;
}
