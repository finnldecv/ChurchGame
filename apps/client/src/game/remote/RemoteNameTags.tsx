import { useHiddenPlayersStore } from "../../stores/hiddenPlayersStore";
import { useRemotePlayersStore } from "../../stores/remotePlayersStore";
import { NameTag } from "./NameTag";
import { useNearbyRemoteIds } from "./useNearbyRemoteIds";

/** Tags for the nearest remote players only (see `useNearbyRemoteIds`). */
export function RemoteNameTags() {
  const players = useRemotePlayersStore((state) => state.players);
  const taggedIds = useNearbyRemoteIds();
  const hidden = useHiddenPlayersStore((state) => state.ids);

  return (
    <>
      {players
        .filter((player) => taggedIds.includes(player.id) && !hidden.has(player.id))
        .map((player) => (
          <NameTag key={player.id} id={player.id} name={player.name} />
        ))}
    </>
  );
}
