import type { PrayerRequestItem } from "@church/shared";
import { useState } from "react";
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
 * confirm); other cards have the "I prayed for this" button.
 */
export function PrayerRequestCard({ item, busy, onPray, onDelete }: Props) {
  const [confirming, setConfirming] = useState(false);

  return (
    <li className="bg-bg-surface-muted border-border-default flex flex-col gap-3 rounded-2xl border p-4">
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
                  setConfirming(false);
                  onDelete(item.id);
                }}
              >
                Yes, delete
              </Button>
              <Button variant="secondary" onClick={() => setConfirming(false)}>
                Keep it
              </Button>
            </div>
          ) : (
            <Button variant="secondary" disabled={busy} onClick={() => setConfirming(true)}>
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
