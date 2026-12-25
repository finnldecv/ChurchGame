import {
  CANDLE_INTENTION_MAX_LENGTH,
  CANDLE_STYLES,
  DEFAULT_CANDLE_STYLE,
  candleSlotNumber,
  type CandleFailure,
  type LightCandleMessage,
} from "@church/shared";
import { useEffect, useId, useRef, useState } from "react";
import { sendLightCandle } from "../../net/candleSender";
import { refreshProfile } from "../../net/profileApi";
import { CANDLE_REPLY_TIMEOUT_MS, useCandleStore } from "../../stores/candleStore";
import { useProfileStore } from "../../stores/profileStore";
import { Button } from "../components/Button";
import { Modal } from "../components/Modal";
import { RadioCard, RadioGroup } from "../components/RadioGroup";
import {
  CANDLE_COUNTER_FROM,
  CANDLE_FAILURE_MESSAGES,
  CANDLE_PRIVATE_NOTE,
  CANDLE_PUBLIC_NOTE,
  candleSlotLabel,
} from "./candleText";
import { hasRewards, unlockChoices } from "./unlockChoices";

/**
 * Light a candle: an optional intention, private unless the player ticks the box. Opened from the
 * candle slot action through `candleStore`. Text is typed into a field and never rendered as HTML.
 */
export function CandleModal() {
  const slotId = useCandleStore((state) => state.lightSlotId);
  const pending = useCandleStore((state) => state.pending);
  const result = useCandleStore((state) => state.result);

  // Success closes the modal; the candle itself arrives through the room state.
  useEffect(() => {
    if (result?.ok) useCandleStore.getState().close();
  }, [result]);

  // No answer in time: treat the stand as unavailable instead of waiting forever.
  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => useCandleStore.getState().fail(), CANDLE_REPLY_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [pending]);

  return (
    <Modal
      open={slotId !== null}
      onOpenChange={(open) => {
        if (!open) useCandleStore.getState().close();
      }}
      title="Light a candle"
      description="Light a candle on the stand. You may add an intention. It stays private unless you choose to share it."
    >
      {slotId && <CandleForm slotId={slotId} />}
    </Modal>
  );
}

/** The form. Mounted only while the modal is open, so each candle starts with an empty field. */
function CandleForm({ slotId }: { slotId: string }) {
  const pending = useCandleStore((state) => state.pending);
  const result = useCandleStore((state) => state.result);
  const [intention, setIntention] = useState("");
  const [isPublic, setIsPublic] = useState(false);
  const [styleId, setStyleId] = useState<string>(DEFAULT_CANDLE_STYLE);
  const unlockedItems = useProfileStore((state) => state.profile?.unlockedItems);
  const styles = unlockChoices("candleStyle", CANDLE_STYLES, unlockedItems ?? []);
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const fieldId = useId();
  const noteId = useId();

  // Focus goes to the intention field when the modal opens.
  useEffect(() => fieldRef.current?.focus(), []);

  // What is unlocked matters only once there is a candle to earn.
  useEffect(() => {
    if (hasRewards("candleStyle")) void refreshProfile();
  }, []);

  function submit() {
    if (pending) return;
    const store = useCandleStore.getState();
    store.setPending(true);
    const sent = sendLightCandle({
      slotId,
      intention,
      isPublic,
      styleId: styleId as LightCandleMessage["styleId"],
    });
    if (!sent) store.fail();
  }

  const failure: CandleFailure | null =
    result && !result.ok ? (result.reason ?? "unavailable") : null;
  const remaining = CANDLE_INTENTION_MAX_LENGTH - intention.length;

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <p className="text-text-muted text-sm">{candleSlotLabel(candleSlotNumber(slotId))}</p>
      {styles.length > 1 && (
        <RadioGroup
          label="Candle style"
          value={styleId}
          onValueChange={setStyleId}
          disabled={pending}
        >
          {styles.map((style) => (
            <RadioCard
              key={style.id}
              value={style.id}
              label={style.label}
              disabled={style.lockedNote !== undefined}
              note={style.lockedNote}
            />
          ))}
        </RadioGroup>
      )}
      <div className="flex flex-col gap-1">
        <label htmlFor={fieldId} className="font-semibold">
          Intention (optional)
        </label>
        {/* text-base (16px) keeps iOS from zooming into the field. */}
        <textarea
          id={fieldId}
          ref={fieldRef}
          value={intention}
          maxLength={CANDLE_INTENTION_MAX_LENGTH}
          rows={3}
          disabled={pending}
          onChange={(event) => setIntention(event.target.value)}
          aria-describedby={noteId}
          className="bg-bg-surface-muted text-text-primary placeholder:text-text-muted border-border-default focus-visible:outline-border-focus min-h-24 resize-none rounded-xl border px-4 py-3 text-base transition-colors focus-visible:outline-2"
        />
        {intention.length >= CANDLE_COUNTER_FROM && (
          <p className="text-text-muted text-right text-sm" aria-live="polite">
            {remaining} left
          </p>
        )}
      </div>
      <label className="has-focus-visible:outline-border-focus flex min-h-11 cursor-pointer items-center gap-3 has-focus-visible:outline-2">
        <input
          type="checkbox"
          checked={isPublic}
          disabled={pending}
          onChange={(event) => setIsPublic(event.target.checked)}
          className="accent-accent-primary h-5 w-5 shrink-0"
        />
        <span>Let other players read it</span>
      </label>
      <p id={noteId} className="text-text-muted text-sm">
        {isPublic && intention.trim() !== "" ? CANDLE_PUBLIC_NOTE : CANDLE_PRIVATE_NOTE}
      </p>
      {failure && (
        <p role="alert" className="text-state-error text-sm">
          {CANDLE_FAILURE_MESSAGES[failure]}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={() => useCandleStore.getState().close()}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? "Lighting…" : "Light the candle"}
        </Button>
      </div>
    </form>
  );
}
