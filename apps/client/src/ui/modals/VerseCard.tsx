import { useVerseStore } from "../../stores/verseStore";
import { Button } from "../components/Button";
import { Modal } from "../components/Modal";
import { VERSE_UNAVAILABLE_TEXT } from "./verseText";

/**
 * The welcome board card: today's verse, the same for everyone on the same UTC day. The text and
 * the reference are plain text nodes, so they are never read as HTML.
 */
export function VerseCard() {
  const open = useVerseStore((state) => state.open);
  const status = useVerseStore((state) => state.status);
  const verse = useVerseStore((state) => state.verse);
  const close = () => useVerseStore.getState().closeCard();

  return (
    <Modal
      open={open}
      onOpenChange={(next) => {
        if (!next) close();
      }}
      title="Today's verse"
      description="The Bible verse shown on the welcome board today."
    >
      <div className="flex flex-1 flex-col gap-6">
        {status === "ready" && verse ? (
          <figure className="flex flex-col gap-3">
            <blockquote className="font-serif text-2xl leading-snug break-words">
              {verse.text}
            </blockquote>
            <figcaption className="text-text-muted text-sm font-semibold">
              {verse.reference}
            </figcaption>
          </figure>
        ) : status === "error" ? (
          <p className="text-text-muted text-base">{VERSE_UNAVAILABLE_TEXT}</p>
        ) : (
          <div role="status" aria-label="Loading today's verse" className="flex flex-col gap-3">
            <div className="bg-bg-surface-muted h-6 w-full animate-pulse rounded-full" />
            <div className="bg-bg-surface-muted h-6 w-4/5 animate-pulse rounded-full" />
            <div className="bg-bg-surface-muted h-4 w-1/3 animate-pulse rounded-full" />
          </div>
        )}
        <div className="mt-auto flex justify-end">
          <Button variant="secondary" onClick={close}>
            Close
          </Button>
        </div>
      </div>
    </Modal>
  );
}
