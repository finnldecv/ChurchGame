import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import type { Group, Mesh } from "three";
import { usePlayerStore } from "../../stores/playerStore";
import { AvatarModel } from "../avatar/AvatarModel";
import { AVATAR_SKIN_COLOR } from "../avatar/avatarLook";
import { HAND_SIZE, computeAvatarPose, createAvatarPose } from "../avatar/avatarPose";

// Reused every frame: no allocation in the loop.
const pose = createAvatarPose();

// ecctrl turns the body so its local +Z points along the movement direction.
export function PlayerAvatar() {
  // Our look, from the server's state (selector: it changes once per join).
  const avatar = usePlayerStore((state) => state.avatar);
  const group = useRef<Group>(null);
  const hand = useRef<Mesh>(null);
  // The emote last seen and the clock time it first appeared, for the pose's own timeline.
  const seen = useRef({ emote: "" as string, since: 0 });

  useFrame(({ clock }) => {
    const node = group.current;
    if (!node) return;
    const { animation, emote, seatId } = usePlayerStore.getState();
    if (seen.current.emote !== emote) {
      seen.current.emote = emote;
      seen.current.since = clock.elapsedTime;
    }
    computeAvatarPose(
      animation,
      clock.elapsedTime,
      pose,
      emote,
      clock.elapsedTime - seen.current.since,
      // The seated pose is drawn from the seat pose the server gave us, whatever the body is doing.
      seatId !== "",
    );
    node.position.y = pose.y;
    node.scale.y = pose.scaleY;
    node.rotation.x = pose.leanX;
    node.rotation.z = pose.rollZ;
    const handNode = hand.current;
    if (handNode) {
      handNode.visible = pose.handShown;
      handNode.position.set(pose.handX, pose.handY, pose.handZ);
    }
  });

  return (
    <group ref={group}>
      <AvatarModel bodyPreset={avatar.bodyPreset} outfitColor={avatar.outfitColor} />
      <mesh ref={hand} castShadow visible={false}>
        <boxGeometry args={[HAND_SIZE, HAND_SIZE, HAND_SIZE]} />
        <meshStandardMaterial color={AVATAR_SKIN_COLOR} />
      </mesh>
    </group>
  );
}
