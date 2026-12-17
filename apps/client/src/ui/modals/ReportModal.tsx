import { REPORT_REASONS, type ReportReason } from "@church/shared";
import { useEffect, useId, useState } from "react";
import { sendReport } from "../../net/reportSender";
import {
  REPORT_REPLY_TIMEOUT_MS,
  useReportStore,
  type ReportTarget,
} from "../../stores/reportStore";
import { showToast } from "../../stores/toastStore";
import { Button } from "../components/Button";
import { Modal } from "../components/Modal";
import { reportReturnFocus } from "./reportFocus";
import {
  REPORT_FAILURE_MESSAGES,
  REPORT_REASON_LABELS,
  REPORT_SUCCESS_MESSAGE,
} from "./reportText";

/**
 * Report a player: pick a reason, send. Opened from the People panel through `reportStore`.
 * Names are plain text. Nothing is preselected, and Submit stays off until a reason is chosen.
 */
export function ReportModal() {
  const target = useReportStore((state) => state.target);
  const pending = useReportStore((state) => state.pending);
  const result = useReportStore((state) => state.result);
  // The answer: success and "already reported" close the modal with a toast; failures stay.
  useEffect(() => {
    if (!result) return;
    if (result.ok) showToast(REPORT_SUCCESS_MESSAGE);
    else if (result.reason === "duplicate") showToast(REPORT_FAILURE_MESSAGES.duplicate);
    else return;
    useReportStore.getState().close();
  }, [result]);

  // No answer in time: treat the service as down instead of waiting forever.
  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(
      () => useReportStore.getState().fail("unavailable"),
      REPORT_REPLY_TIMEOUT_MS,
    );
    return () => clearTimeout(timer);
  }, [pending]);

  return (
    <Modal
      open={target !== null}
      onOpenChange={(open) => {
        if (!open) useReportStore.getState().close();
      }}
      title={target ? `Report ${target.name}` : "Report"}
      description="Choose a reason to report this person to the moderators."
      returnFocusRef={reportReturnFocus}
    >
      {target && <ReportForm target={target} />}
    </Modal>
  );
}

/** The form. Mounted only while the modal is open, so each report starts with nothing chosen. */
function ReportForm({ target }: { target: ReportTarget }) {
  const pending = useReportStore((state) => state.pending);
  const result = useReportStore((state) => state.result);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const groupName = useId();

  function submit() {
    if (!target || !reason || pending) return;
    const store = useReportStore.getState();
    store.setPending(true);
    if (!sendReport(target.id, reason)) store.fail("unavailable");
  }

  const error = result && !result.ok && result.reason !== "duplicate" ? result.reason : null;

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <fieldset className="flex flex-col gap-2" disabled={pending}>
        <legend className="text-text-muted mb-2 text-sm">Why are you reporting them?</legend>
        {REPORT_REASONS.map((value) => (
          <label
            key={value}
            className="border-border-default has-checked:bg-bg-surface-muted has-checked:border-border-focus has-focus-visible:outline-border-focus flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border px-3 has-focus-visible:outline-2"
          >
            <input
              type="radio"
              name={groupName}
              value={value}
              checked={reason === value}
              onChange={() => setReason(value)}
              className="accent-accent-primary h-5 w-5 shrink-0"
            />
            <span>{REPORT_REASON_LABELS[value]}</span>
          </label>
        ))}
      </fieldset>
      <p className="text-text-muted text-sm">
        A few recent chat messages are sent along with your report so a moderator can see what
        happened.
      </p>
      {error && (
        <p role="alert" className="text-state-error text-sm">
          {REPORT_FAILURE_MESSAGES[error]}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={() => useReportStore.getState().close()}>
          Cancel
        </Button>
        <Button type="submit" disabled={!reason || pending}>
          {pending ? "Sending…" : "Submit"}
        </Button>
      </div>
    </form>
  );
}
