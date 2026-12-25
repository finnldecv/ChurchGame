import { Settings, User, Users } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { IconButton } from "../components/IconButton";
import { ProfileModal } from "../modals/ProfileModal";
import { SettingsModal } from "../modals/SettingsModal";
import { PeoplePanel } from "./PeoplePanel";

export function TopRightButtons() {
  const settingsButton = useRef<HTMLButtonElement>(null);
  const peopleButton = useRef<HTMLButtonElement>(null);
  const profileButton = useRef<HTMLButtonElement>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [peopleOpen, setPeopleOpen] = useState(false);

  const closePeople = useCallback(() => {
    setPeopleOpen(false);
    peopleButton.current?.focus();
  }, []);

  return (
    <>
      <div className="pointer-events-none absolute top-[calc(0.75rem+var(--safe-top))] right-[calc(0.75rem+var(--safe-right))] z-(--z-hud) flex gap-2">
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
          onClick={() => setPeopleOpen((open) => !open)}
          className="pointer-events-auto"
        >
          <Users className="h-6 w-6" strokeWidth={2} />
        </IconButton>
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
