import { useRef } from "react";
import { flushSync } from "react-dom";
import { useBlockListStore } from "../../stores/blockListStore";
import { showToast } from "../../stores/toastStore";
import { Button } from "../components/Button";
import { MODE_LABEL } from "../hud/peopleRows";

/** The saved list, even for people who are not in the hall right now. */
export function SafetyTab() {
  const entries = useBlockListStore((state) => state.entries);
  const remove = useBlockListStore((state) => state.remove);

  const rootRef = useRef<HTMLDivElement>(null);

  // The row and its button go away: focus the row that took its place, or the tab panel. The
  // panel is a tab stop, so Tab still moves on from it.
  function undoEntry(key: string, index: number) {
    flushSync(() => remove(key));
    const buttons = rootRef.current?.querySelectorAll("button");
    const next = buttons?.[Math.min(index, buttons.length - 1)];
    (next ?? rootRef.current?.closest<HTMLElement>('[role="tabpanel"]'))?.focus();
  }

  if (entries.length === 0) {
    return (
      <div ref={rootRef}>
        <p className="text-text-muted text-sm">You haven't muted or blocked anyone.</p>
      </div>
    );
  }
  return (
    <div ref={rootRef}>
      <ul className="flex flex-col gap-2">
        {entries.map((entry, index) => {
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
                  undoEntry(entry.key, index);
                  showToast(`${entry.mode === "block" ? "Unblocked" : "Unmuted"} ${entry.name}`);
                }}
              >
                {undo}
              </Button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
