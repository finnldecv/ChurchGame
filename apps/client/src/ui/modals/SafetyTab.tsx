import { useBlockListStore } from "../../stores/blockListStore";
import { showToast } from "../../stores/toastStore";
import { Button } from "../components/Button";
import { MODE_LABEL } from "../hud/peopleRows";

/** The saved list, even for people who are not in the hall right now. */
export function SafetyTab() {
  const entries = useBlockListStore((state) => state.entries);
  const remove = useBlockListStore((state) => state.remove);

  if (entries.length === 0) {
    return <p className="text-text-muted text-sm">You haven't muted or blocked anyone.</p>;
  }
  return (
    <ul className="flex flex-col gap-2">
      {entries.map((entry) => {
        const undo = entry.mode === "block" ? "Unblock" : "Unmute";
        return (
          <li
            key={entry.key}
            className="border-border-default flex items-center justify-between gap-2 rounded-xl border p-2"
          >
            <div className="min-w-0">
              <span className="block truncate font-semibold">{entry.name || "Unknown"}</span>
              <span className="text-text-muted block text-sm">{MODE_LABEL[entry.mode]}</span>
            </div>
            <Button
              variant="secondary"
              aria-label={`${undo} ${entry.name || "Unknown"}`}
              onClick={() => {
                remove(entry.key);
                showToast(`${entry.mode === "block" ? "Unblocked" : "Unmuted"} ${entry.name}`);
              }}
            >
              {undo}
            </Button>
          </li>
        );
      })}
    </ul>
  );
}
