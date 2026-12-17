import type { ReportFailure, ReportResult } from "@church/shared";
import { create } from "zustand";

/** How long the modal waits for the server's answer before it treats the service as down. */
export const REPORT_REPLY_TIMEOUT_MS = 10_000;

export interface ReportTarget {
  /** Session id, as in `state.players`. */
  id: string;
  name: string;
}

interface ReportState {
  /** Who is being reported. The modal is open while this is set. */
  target: ReportTarget | null;
  /** True between Submit and the server's answer. */
  pending: boolean;
  /** The last answer. Cleared on open and on a new Submit. */
  result: ReportResult | null;
  open: (target: ReportTarget) => void;
  close: () => void;
  setPending: (pending: boolean) => void;
  receive: (result: ReportResult) => void;
  /** Gives up waiting: shows the same message as "unavailable". */
  fail: (reason: ReportFailure) => void;
}

export const useReportStore = create<ReportState>((set, get) => ({
  target: null,
  pending: false,
  result: null,
  open: (target) => set({ target, pending: false, result: null }),
  close: () => set({ target: null, pending: false, result: null }),
  setPending: (pending) => set({ pending, result: pending ? null : get().result }),
  // An answer nobody is waiting for (the modal was closed) is ignored.
  receive: (result) => {
    if (!get().pending) return;
    set({ pending: false, result });
  },
  fail: (reason) => {
    if (!get().pending) return;
    set({ pending: false, result: { ok: false, reason } });
  },
}));
