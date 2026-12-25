import { Settings, User, UserPlus, Users } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { useAuthStore } from "../../stores/authStore";
import { incomingCount, useFriendStore } from "../../stores/friendStore";
import { IconButton } from "../components/IconButton";
import { ProfileModal } from "../modals/ProfileModal";
import { FriendsPanel } from "../friends/FriendsPanel";
import { SettingsModal } from "../modals/SettingsModal";
import { PeoplePanel } from "./PeoplePanel";

export function TopRightButtons() {
  const settingsButton = useRef<HTMLButtonElement>(null);
  const peopleButton = useRef<HTMLButtonElement>(null);
  const profileButton = useRef<HTMLButtonElement>(null);
  const friendsButton = useRef<HTMLButtonElement>(null);
  // Without accounts there is nobody who could be a friend.
  const accounts = useAuthStore((state) => state.configured);
  const waiting = useFriendStore((state) => incomingCount(state.items));
  const [profileOpen, setProfileOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  // People and Friends share one place on the screen.
  const [panel, setPanel] = useState<"people" | "friends" | null>(null);
  const peopleOpen = panel === "people";
  const friendsOpen = panel === "friends";
  const toggle = (name: "people" | "friends") => setPanel((open) => (open === name ? null : name));

  const closePeople = useCallback(() => {
    setPanel(null);
    peopleButton.current?.focus();
  }, []);
  const closeFriends = useCallback(() => {
    setPanel(null);
    friendsButton.current?.focus();
  }, []);

  return (
    <>
      <div className="pointer-events-none absolute top-[calc(0.75rem+var(--safe-top))] right-[calc(0.75rem+var(--safe-right))] z-(--z-hud) flex gap-2 max-sm:gap-1">
        <IconButton
          ref={profileButton}
          label="Profile"
          onClick={() => setProfileOpen(true)}
          className="pointer-events-auto"
        >
          <User className="h-6 w-6" strokeWidth={2} />
        </IconButton>
        <IconButton
          ref={peopleButton}
          label="People"
          aria-expanded={peopleOpen}
          onClick={() => toggle("people")}
          className="pointer-events-auto"
        >
          <Users className="h-6 w-6" strokeWidth={2} />
        </IconButton>
        {accounts && (
          <IconButton
            ref={friendsButton}
            label={
              waiting === 0 ? "Friends" : `Friends, ${waiting} request${waiting === 1 ? "" : "s"}`
            }
            aria-expanded={friendsOpen}
            onClick={() => toggle("friends")}
            className="pointer-events-auto relative"
          >
            <UserPlus className="h-6 w-6" strokeWidth={2} />
            {waiting > 0 && (
              <span
                aria-hidden="true"
                className="bg-accent-primary text-text-primary absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs font-semibold"
              >
                {waiting}
              </span>
            )}
          </IconButton>
        )}
        <IconButton
          ref={settingsButton}
          label="Settings"
          onClick={() => setSettingsOpen(true)}
          className="pointer-events-auto"
        >
          <Settings className="h-6 w-6" strokeWidth={2} />
        </IconButton>
      </div>
      {peopleOpen && <PeoplePanel onClose={closePeople} />}
      {friendsOpen && <FriendsPanel onClose={closeFriends} />}
      <ProfileModal
        open={profileOpen}
        onOpenChange={setProfileOpen}
        returnFocusRef={profileButton}
      />
      <SettingsModal
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        returnFocusRef={settingsButton}
      />
    </>
  );
}
