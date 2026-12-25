import type { FriendItem } from "@church/shared";
import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { joinFriendHall } from "../../net/connection";
import { acceptFriend, refreshFriends, removeFriend } from "../../net/friendsApi";
import { FRIENDS_UNAVAILABLE_TEXT } from "../../settings/friendText";
import { useAuthStore } from "../../stores/authStore";
import { useFriendStore } from "../../stores/friendStore";
import { Button } from "../components/Button";

interface FriendsPanelProps {
  onClose: () => void;
}

/**
 * Requests and friends (Spec 53). A popover under the Friends button on a desktop and a bottom
 * sheet under 640 px. Esc closes it. Names are always plain text.
 */
export function FriendsPanel({ onClose }: FriendsPanelProps) {
  const signedIn = useAuthStore((state) => state.status === "signedIn");
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      // A layer on top (report dialog, emote wheel, Settings) takes its own Esc.
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (document.querySelector('[role="dialog"]')) return;
      onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <section
      aria-label="Friends"
      className="bg-bg-surface text-text-primary pointer-events-auto absolute top-[calc(4rem+var(--safe-top))] right-[calc(0.75rem+var(--safe-right))] z-(--z-popover) flex max-h-[60dvh] w-80 flex-col rounded-2xl p-3 pb-[calc(0.75rem+var(--safe-bottom))] shadow-xl max-sm:fixed max-sm:inset-x-0 max-sm:top-auto max-sm:right-0 max-sm:bottom-0 max-sm:max-h-[70dvh] max-sm:w-auto max-sm:rounded-b-none"
    >
      <div className="mb-2 flex items-center justify-between">
        <h2 className="font-serif text-lg font-semibold">Friends</h2>
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Close friends"
          className="text-text-muted hover:bg-bg-surface-muted focus-visible:outline-border-focus -mr-1 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full transition-colors focus-visible:outline-2"
        >
          <X className="h-5 w-5" strokeWidth={2} />
        </button>
      </div>
      {signedIn ? (
        // A row's buttons go away with the change, so focus moves here first.
        <FriendList onClose={onClose} keepFocus={() => closeRef.current?.focus()} />
      ) : (
        <p className="text-text-muted py-2 text-sm">Sign in to add friends.</p>
      )}
    </section>
  );
}

interface ListProps {
  onClose: () => void;
  keepFocus: () => void;
}

function FriendList({ onClose, keepFocus }: ListProps) {
  const status = useFriendStore((state) => state.status);
  const items = useFriendStore((state) => state.items);
  const actionError = useFriendStore((state) => state.actionError);

  useEffect(() => {
    void refreshFriends();
  }, []);

  const incoming = items.filter((item) => item.incoming);
  const friends = items.filter((item) => item.status === "accepted");
  const sent = items.filter((item) => item.status === "pending" && !item.incoming);
  const row = { onClose, keepFocus };

  return (
    <div className="flex min-h-0 flex-col gap-3 overflow-y-auto">
      <Button
        variant="secondary"
        disabled={status === "loading"}
        onClick={() => void refreshFriends()}
      >
        Refresh
      </Button>
      {actionError && (
        <p role="alert" className="text-state-error text-sm">
          {actionError}
        </p>
      )}
      {status === "error" && (
        <p role="alert" className="text-state-error text-sm">
          {FRIENDS_UNAVAILABLE_TEXT}
        </p>
      )}
      {status === "loading" && items.length === 0 && (
        <p role="status" className="text-text-muted text-sm">
          Loading friends…
        </p>
      )}
      {status === "ready" && items.length === 0 && (
        <p className="text-text-muted text-sm">
          No friends yet. Use the People panel to add someone in your hall.
        </p>
      )}
      <Group title="Requests" items={incoming} {...row} />
      <Group title="Your friends" items={friends} {...row} />
      <Group title="Sent" items={sent} {...row} />
    </div>
  );
}

function Group({ title, items, ...row }: ListProps & { title: string; items: FriendItem[] }) {
  if (items.length === 0) return null;
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold">{title}</h3>
      <ul className="flex flex-col gap-2">
        {items.map((item) => (
          <FriendRow key={item.id} item={item} {...row} />
        ))}
      </ul>
    </section>
  );
}

function FriendRow({ item, onClose, keepFocus }: ListProps & { item: FriendItem }) {
  const busy = useFriendStore((state) => state.busyIds.has(item.id));
  const [confirming, setConfirming] = useState(false);
  const rowRef = useRef<HTMLLIElement>(null);
  const { id, name, hall } = item;

  // Opening and cancelling the confirm replace the pressed button, so focus moves with them.
  function showConfirm(next: boolean) {
    flushSync(() => setConfirming(next));
    const action = next ? "keep" : "remove";
    rowRef.current?.querySelector<HTMLElement>(`[data-action="${action}"]`)?.focus();
  }

  function drop() {
    keepFocus();
    void removeFriend(id);
  }

  let actions;
  if (item.incoming) {
    actions = (
      <>
        <Button
          aria-label={`Accept ${name}`}
          disabled={busy}
          onClick={() => {
            keepFocus();
            void acceptFriend(id);
          }}
        >
          Accept
        </Button>
        <Button variant="secondary" aria-label={`Decline ${name}`} disabled={busy} onClick={drop}>
          Decline
        </Button>
      </>
    );
  } else if (item.status === "pending") {
    actions = (
      <Button
        variant="secondary"
        aria-label={`Cancel request to ${name}`}
        disabled={busy}
        onClick={drop}
      >
        Cancel
      </Button>
    );
  } else if (confirming) {
    actions = (
      <>
        <p className="w-full text-sm">Remove this friend?</p>
        <Button aria-label={`Yes, remove ${name}`} disabled={busy} onClick={drop}>
          Remove
        </Button>
        <Button
          variant="secondary"
          data-action="keep"
          aria-label={`Keep ${name}`}
          onClick={() => showConfirm(false)}
        >
          Keep
        </Button>
      </>
    );
  } else {
    actions = (
      <>
        {hall !== undefined && (
          <Button
            aria-label={`Join ${name}`}
            disabled={busy}
            onClick={() => {
              onClose();
              void joinFriendHall(id);
            }}
          >
            Join
          </Button>
        )}
        <Button
          variant="secondary"
          data-action="remove"
          aria-label={`Remove ${name}`}
          disabled={busy}
          onClick={() => showConfirm(true)}
        >
          Remove
        </Button>
      </>
    );
  }

  return (
    <li ref={rowRef} className="border-border-default flex flex-col gap-2 rounded-xl border p-2">
      <div className="flex min-h-6 items-center justify-between gap-2">
        <span className="min-w-0 truncate font-semibold">{name}</span>
        <span className="text-text-muted shrink-0 text-sm">
          {item.status === "accepted"
            ? hall === undefined
              ? "Not here"
              : `Hall ${hall}`
            : item.incoming
              ? "Wants to be friends"
              : "Waiting for an answer"}
        </span>
      </div>
      <div className="flex flex-wrap gap-2">{actions}</div>
    </li>
  );
}
