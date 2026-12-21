import { useCallback, useRef } from "react";
import { usePlayerStore } from "../../stores/playerStore";
import { AvatarModel, type AvatarStateReader } from "../avatar/AvatarModel";

// ecctrl turns the body so its local +Z points along the movement direction.
export function PlayerAvatar() {
  // Our look, from the server's state (selector: it changes once per join).
  const avatar = usePlayerStore((state) => state.avatar);
  // The emote last seen and the clock time it first appeared, for the avatar's own timeline.
  const seen = useRef({ emote: "" as string, since: 0 });

  // What our avatar is doing, read from the stores each frame (`getState()`, no subscription).
  // Both the rig and the capsule fallback use it: the same state decides the clip and the pose.
  const read = useCallback<AvatarStateReader>((out, time) => {
    const { animation, emote, seatId } = usePlayerStore.getState();
    if (seen.current.emote !== emote) {
      seen.current.emote = emote;
      seen.current.since = time;
    }
    out.anim = animation;
    out.emote = emote;
    // Seated is drawn from the seat pose the server gave us, whatever the body is doing.
    out.seated = seatId !== "";
    out.emoteElapsedSeconds = time - seen.current.since;
  }, []);

  return (
    <AvatarModel
      bodyPreset={avatar.bodyPreset}
      outfitStyle={avatar.outfitStyle}
      outfitColor={avatar.outfitColor}
      read={read}
    />
  );
}
