import { BUBBLE_MAX_CHARS } from "../../settings/chatSettings";
import { useChatStore } from "../../stores/chatStore";
import { useConnectionStore } from "../../stores/connectionStore";
import { useHiddenPlayersStore } from "../../stores/hiddenPlayersStore";
import { truncateForBubble } from "../../ui/chat/chatText";
import { SpeechBubble } from "./SpeechBubble";
import { useNearbyRemoteIds } from "./useNearbyRemoteIds";

/**
 * Bubbles for the local player (always) and the nearest remote players (the same selection as
 * name tags, so the DOM stays within `NAME_TAG_MAX_COUNT` + 1 elements). Re-renders only when a
 * message arrives, a speaker leaves or the nearby set changes, never per frame.
 */
export function SpeechBubbles() {
  const lastBySender = useChatStore((state) => state.lastBySender);
  const ownId = useConnectionStore((state) => state.sessionId);
  const nearbyIds = useNearbyRemoteIds();
  const hidden = useHiddenPlayersStore((state) => state.ids);

  const speakers = Object.keys(lastBySender).filter(
    (id) => id === ownId || (nearbyIds.includes(id) && !hidden.has(id)),
  );
  return (
    <>
      {speakers.map((id) => {
        const last = lastBySender[id]!;
        return (
          <SpeechBubble
            key={`${id}:${last.id}`}
            senderId={id}
            local={id === ownId}
            text={truncateForBubble(last.text, BUBBLE_MAX_CHARS)}
            shownAt={last.shownAt}
          />
        );
      })}
    </>
  );
}
