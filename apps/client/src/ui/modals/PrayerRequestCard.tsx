import type { PrayerRequestItem } from "@church/shared";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Button } from "../components/Button";
import { PRAYER_WAITING_TEXT, PRAYER_YOURS_TEXT, ageLabel, prayedLabel } from "./prayerText";

interface Props {
  item: PrayerRequestItem;
  /** A pray or delete for this card is in flight. */
  busy: boolean;
  onPray: (id: string) => void;
  onDelete: (id: string) => void;
}

/**
 * One prayer request. The text is rendered as a text node, never as HTML; `pre-wrap` keeps its
 * line breaks. There is no author name. Your own cards say "Yours" and can be deleted (after a
 * confirm; `onDelete` must move focus, because the card goes away); other cards have the "I prayed for this" button.
 */
export function PrayerRequestCard({ item, busy, onPray, onDelete }: Props) {
  const [confirming, setConfirming] = useState(false);
  const cardRef = useRef<HTMLLIElement>(null);

  // Opening and cancelling the confirm replace the pressed button, so focus moves with them.
  function showConfirm(next: boolean) {
    flushSync(() => setConfirming(next));
    const action = next ? "keep" : "delete";
    cardRef.current?.querySelector<HTMLElement>(`[data-action="${action}"]`)?.focus();
  }

  return (
    <li
      ref={cardRef}
      className="bg-bg-surface-muted border-border-default flex flex-col gap-3 rounded-2xl border p-4"
    >
      <div className="flex flex-wrap items-center gap-2 text-sm">
        {item.mine && <span className="text-text-primary font-semibold">{PRAYER_YOURS_TEXT}</span>}
        {item.mine && item.status === "pending" && (
          <span className="bg-bg-surface text-text-muted border-border-default rounded-full border px-2 py-0.5">
            {PRAYER_WAITING_TEXT}
          </span>
        )}
        <span className="text-text-muted">{ageLabel(item.createdAt)}</span>
      </div>

      {/* A text node: React escapes it, so `<b>x</b>` shows literally. */}
      <p className="font-serif text-lg break-words whitespace-pre-wrap">{item.text}</p>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-text-muted text-sm">{prayedLabel(item.prayedCount)}</span>
        {item.mine ? (
          confirming ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm">Delete this request?</span>
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => {
                  onDelete(item.id);
                  setConfirming(false);
                }}
              >
                Yes, delete
              </Button>
              <Button variant="secondary" data-action="keep" onClick={() => showConfirm(false)}>
                Keep it
              </Button>
            </div>
          ) : (
            <Button
              variant="secondary"
              data-action="delete"
              disabled={busy}
              onClick={() => showConfirm(true)}
            >
              Delete
            </Button>
          )
        ) : (
          <Button
            aria-pressed={item.prayedByMe}
            disabled={item.prayedByMe || busy}
            onClick={() => onPray(item.id)}
          >
            {item.prayedByMe ? "You prayed" : "I prayed for this"}
          </Button>
        )}
      </div>
    </li>
  );
}
