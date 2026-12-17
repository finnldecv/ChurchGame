import { Settings } from "lucide-react";
import { useRef, useState } from "react";
import { IconButton } from "../components/IconButton";
import { SettingsModal } from "../modals/SettingsModal";

export function TopRightButtons() {
  const settingsButton = useRef<HTMLButtonElement>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);

  return (
    <>
      <div className="pointer-events-none absolute top-3 right-3 z-10 flex gap-2">
        <IconButton
          ref={settingsButton}
          label="Settings"
          onClick={() => setSettingsOpen(true)}
          className="pointer-events-auto"
        >
          <Settings className="h-6 w-6" strokeWidth={2} />
        </IconButton>
      </div>
      <SettingsModal
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        returnFocusRef={settingsButton}
      />
    </>
  );
}
