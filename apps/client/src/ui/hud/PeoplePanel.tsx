import { X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { sendFriendRequest } from "../../net/friendSender";
import { useAuthStore } from "../../stores/authStore";
import { useBlockListStore } from "../../stores/blockListStore";
import { useHiddenPlayersStore } from "../../stores/hiddenPlayersStore";
import { useRemotePlayersStore } from "../../stores/remotePlayersStore";
import { useReportStore } from "../../stores/reportStore";
import { showToast } from "../../stores/toastStore";
import { Button } from "../components/Button";
import { reportReturnFocus } from "../modals/reportFocus";
import { MODE_LABEL, peopleRows, type PersonRow } from "./peopleRows";

interface PeoplePanelProps {
  onClose: () => void;
}

const FULL_MESSAGE = "Your list is full. Remove someone in Settings, Safety first.";

/**
 * Everyone else in this hall, with Mute and Block actions. A popover under the People button on
 * a desktop and a bottom sheet under 640 px. Esc closes it. Names are always plain text.
 */
export function PeoplePanel({ onClose }: PeoplePanelProps) {
  const players = useRemotePlayersStore((state) => state.players);
  const ownUserKey = useRemotePlayersStore((state) => state.ownUserKey);
  const hiddenIds = useHiddenPlayersStore((state) => state.ids);
  const entries = useBlockListStore((state) => state.entries);
  const setMode = useBlockListStore((state) => state.setMode);
  const remove = useBlockListStore((state) => state.remove);
  // Friends are for accounts (Spec 53). The server checks again.
  const signedIn = useAuthStore((state) => state.status === "signedIn");
  const closeRef = useRef<HTMLButtonElement>(null);
  // The row waiting for "Block?" to be confirmed.
  const [confirmKey, setConfirmKey] = useState<string | null>(null);

  const rows = useMemo(
    () =>
      peopleRows({
        players,
        ownUserKey,
        hiddenIds,
        modes: new Map(entries.map((entry) => [entry.key, entry.mode])),
      }),
    [players, ownUserKey, hiddenIds, entries],
  );

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      // A layer on top (report dialog, emote wheel) already took this Esc.
      if (event.key !== "Escape" || event.defaultPrevented) return;
      // A dialog on top (Settings) handles its own Esc.
      if (document.querySelector('[role="dialog"]')) return;
      onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  function apply(row: PersonRow, mode: "mute" | "block" | null) {
    setConfirmKey(null);
    if (mode === null) {
      remove(row.userKey);
      showToast(`${row.mode === "block" ? "Unblocked" : "Unmuted"} ${row.name}`);
      return;
    }
    if (!setMode(row.userKey, row.name, mode)) {
      showToast(FULL_MESSAGE);
      return;
    }
    showToast(`${mode === "block" ? "Blocked" : "Muted"} ${row.name}`);
  }

  // The pressed button is replaced by the next step, so move focus within the row.
  function moveFocus(from: HTMLElement, action: "block" | "cancel", update: () => void) {
    const rowElement = from.closest("li");
    flushSync(update);
    rowElement?.querySelector<HTMLElement>(`[data-action="${action}"]`)?.focus();
  }

  // An unblocked person is off the list until the server says they are no longer hidden.
  function unblock(from: HTMLElement, row: PersonRow) {
    flushSync(() => apply(row, null));
    if (!from.isConnected) closeRef.current?.focus();
  }

  return (
    <section
      aria-label="People in this hall"
      className="bg-bg-surface text-text-primary pointer-events-auto absolute top-[calc(4rem+var(--safe-top))] right-[calc(0.75rem+var(--safe-right))] z-(--z-popover) flex max-h-[60dvh] w-80 flex-col rounded-2xl p-3 pb-[calc(0.75rem+var(--safe-bottom))] shadow-xl max-sm:fixed max-sm:inset-x-0 max-sm:top-auto max-sm:right-0 max-sm:bottom-0 max-sm:max-h-[70dvh] max-sm:w-auto max-sm:rounded-b-none"
    >
      <div className="mb-2 flex items-center justify-between">
        <h2 className="font-serif text-lg font-semibold">People</h2>
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Close people"
          className="text-text-muted hover:bg-bg-surface-muted focus-visible:outline-border-focus -mr-1 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full transition-colors focus-visible:outline-2"
        >
          <X className="h-5 w-5" strokeWidth={2} />
        </button>
      </div>
      {rows.length === 0 ? (
        <p className="text-text-muted py-2 text-sm">No one else is here yet.</p>
      ) : (
        <ul className="flex flex-col gap-2 overflow-y-auto">
          {rows.map((row) => (
            <li
              key={row.id}
              className="border-border-default flex flex-col gap-2 rounded-xl border p-2"
            >
              <div className="flex min-h-6 items-center justify-between gap-2">
                <span className="min-w-0 truncate font-semibold">{row.name}</span>
                {row.mode && (
                  <span className="bg-bg-surface-muted shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold">
                    {MODE_LABEL[row.mode]}
                  </span>
                )}
              </div>
              {confirmKey === row.userKey ? (
                <div className="flex flex-col gap-2">
                  <p className="text-sm">They won't see you and you won't see them. Block?</p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      onClick={(event) =>
                        moveFocus(event.currentTarget, "block", () => apply(row, "block"))
                      }
                    >
                      Block
                    </Button>
                    <Button
                      variant="secondary"
                      data-action="cancel"
                      onClick={(event) =>
                        moveFocus(event.currentTarget, "block", () => setConfirmKey(null))
                      }
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {signedIn && row.mode !== "block" && (
                    <Button
                      variant="secondary"
                      aria-label={`Add ${row.name} as a friend`}
                      onClick={() => sendFriendRequest(row.id)}
                    >
                      Add friend
                    </Button>
                  )}
                  {row.mode !== "block" && (
                    <Button
                      variant="secondary"
                      aria-label={`${row.mode === "mute" ? "Unmute" : "Mute"} ${row.name}`}
                      onClick={() => apply(row, row.mode === "mute" ? null : "mute")}
                    >
                      {row.mode === "mute" ? "Unmute" : "Mute"}
                    </Button>
                  )}
                  <Button
                    variant="secondary"
                    aria-label={`${row.mode === "block" ? "Unblock" : "Block"} ${row.name}`}
                    data-action="block"
                    onClick={(event) => {
                      if (row.mode === "block") return unblock(event.currentTarget, row);
                      moveFocus(event.currentTarget, "cancel", () => setConfirmKey(row.userKey));
                    }}
                  >
                    {row.mode === "block" ? "Unblock" : "Block"}
                  </Button>
                  <Button
                    variant="secondary"
                    aria-label={`Report ${row.name}`}
                    onClick={(event) => {
                      reportReturnFocus.current = event.currentTarget;
                      useReportStore.getState().open({ id: row.id, name: row.name });
                    }}
                  >
                    Report
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
